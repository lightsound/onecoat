package main

// 映すアプリのVite+を起こす役（mirror/host.mjs）を、子として動かす。
// 外枠は起こして、住所の材料（番号と秘密の名前）を画面へ運ぶだけ。判断はしない。

import (
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
)

// Mirror は、映すアプリの住所の材料。枠の住所は http://枠の名前-Secret.localhost:Port/ 。
// 映すアプリが無いとき、起こせなかったときは Port が 0 で、Why に理由が入る。
type Mirror struct {
	Port   int    `json:"port"`
	Secret string `json:"secret"`
	Why    string `json:"why"`
	// 並べる画面の道（"/s/winter" など）。今は起動のときに MIRROR_PATHS でもらう（相手のコードから読み取る形は、まだ無い）
	Paths []string `json:"paths"`
}

// mirrorPaths は、MIRROR_PATHS（カンマ区切り）を道の一覧にする。無ければ、最初の画面だけ。
func mirrorPaths(list string) []string {
	var paths []string
	for p := range strings.SplitSeq(list, ",") {
		if p = strings.TrimSpace(p); strings.HasPrefix(p, "/") {
			paths = append(paths, p)
		}
	}
	if len(paths) == 0 {
		return []string{"/"}
	}
	return paths
}

type mirrorHost struct {
	once sync.Once
	done chan struct{}
	got  Mirror
	// 入力を持ち続ける。外枠が終わると閉じて、起こす役も止まる
	in io.WriteCloser
}

func newMirrorHost() *mirrorHost { return &mirrorHost{done: make(chan struct{})} }

// hostScript は、起こす役の場所。MIRROR_HOST があればそれ（開発と確かめ）、なければアプリの中。
func hostScript() (string, error) {
	if h := os.Getenv("MIRROR_HOST"); h != "" {
		return h, nil
	}
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return filepath.Join(filepath.Dir(exe), "..", "Resources", "mirror", "host.mjs"), nil
}

// mirrorCache は、Vite+の控えの場所。相手のリポジトリの外に、相手ごとに分けて置く。
func mirrorCache(root string) (string, error) {
	dir, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256([]byte(root))
	return filepath.Join(dir, "Onecoat", "mirror", hex.EncodeToString(sum[:8])), nil
}

// start は、root のアプリを起こす。終わりは待たない。結果は wait でもらう。
func (m *mirrorHost) start(root string) {
	m.once.Do(func() {
		go func() {
			defer close(m.done)
			if root == "" {
				m.got = Mirror{Why: "映すアプリが選ばれていない"}
				return
			}
			got, err := m.run(root)
			if err != nil {
				got = Mirror{Why: err.Error()}
				fmt.Println("映すアプリを起こせない:", err)
			}
			got.Paths = mirrorPaths(os.Getenv("MIRROR_PATHS"))
			m.got = got
		}()
	})
}

func (m *mirrorHost) run(root string) (Mirror, error) {
	script, err := hostScript()
	if err != nil {
		return Mirror{}, err
	}
	cache, err := mirrorCache(root)
	if err != nil {
		return Mirror{}, err
	}
	cmd := exec.Command("node", script, root, cache)
	cmd.Stderr = os.Stderr
	in, err := cmd.StdinPipe()
	if err != nil {
		return Mirror{}, err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return Mirror{}, err
	}
	if err := cmd.Start(); err != nil {
		return Mirror{}, err
	}
	m.in = in
	got, err := readUp(out)
	// 残りの出力は読み捨てる（たまると、起こす役が止まる）
	go func() { _, _ = io.Copy(io.Discard, out) }()
	return got, err
}

// readUp は、起こす役の言葉（t の付いた行）を待つ。相手の設定が先に書き出した行は読み飛ばす。
func readUp(out io.Reader) (Mirror, error) {
	lines := bufio.NewScanner(out)
	lines.Buffer(make([]byte, 64*1024), 1024*1024)
	for lines.Scan() {
		var said struct {
			T      string `json:"t"`
			Port   int    `json:"port"`
			Secret string `json:"secret"`
			Why    string `json:"why"`
		}
		if err := json.Unmarshal(lines.Bytes(), &said); err != nil {
			continue
		}
		switch said.T {
		case "up":
			return Mirror{Port: said.Port, Secret: said.Secret}, nil
		case "failed":
			return Mirror{}, errors.New(said.Why)
		}
	}
	if err := lines.Err(); err != nil {
		return Mirror{}, err
	}
	return Mirror{}, errors.New("起こす役が、何も言わずに終わった")
}

func (m *mirrorHost) wait(stop <-chan struct{}) (Mirror, error) {
	select {
	case <-m.done:
		return m.got, nil
	case <-stop:
		return Mirror{}, errors.New("待つのをやめた")
	}
}
