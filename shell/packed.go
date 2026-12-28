package main

// アプリに包んだ形（Onecoat.app）で動くときの、物の場所と道具の見つけ方（12番）。
// 開発と確かめでは、場所を環境の値（CORE、MIRROR など）でもらうので、ここの多くは働かない。
// ここは運ぶだけ。何を直すかなどの判断はしない。

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/egoist/mygo"
)

// 見つかるかを起動のときに知らせる道具（docs/unverified.md の P-1）。無くても起動は止めない。
var tools = []string{"node", "git", "claude", "gh", "vp", "bun"}

// resourcesDir は、アプリの中の物の置き場（Macでは Contents/Resources、ほかでは実行ファイルの隣）。
func resourcesDir() (string, error) { return mygo.App.Path(mygo.PathResources) }

// coreCommand は、本体を起こす命令。CORE があれば、それをBunで動かす（開発と確かめ）。
// なければ、アプリの中の本体（1つにまとめた実行ファイル。Bunが入っていないMacでも動く）。
func coreCommand(store string) (string, []string, error) {
	if c := os.Getenv("CORE"); c != "" {
		return "bun", []string{c, store}, nil
	}
	res, err := resourcesDir()
	if err != nil {
		return "", nil, err
	}
	return filepath.Join(res, "core"), []string{store}, nil
}

const pathMark = "__onecoat_path__"

// pathFrom は、ログインシェルの出力から、印にはさまれたPATHを取り出す。
// シェルの設定が先に何か書き出すことがあるので、印の間だけを読む。
func pathFrom(out string) (string, bool) {
	parts := strings.Split(out, pathMark)
	if len(parts) < 3 || parts[1] == "" {
		return "", false
	}
	return parts[1], true
}

// mergePaths は、PATHをつなぐ。先に書いた物が勝ち、同じ場所は1回だけにする。
func mergePaths(lists ...string) string {
	seen := map[string]bool{}
	var all []string
	for _, list := range lists {
		for _, dir := range filepath.SplitList(list) {
			if dir == "" || seen[dir] {
				continue
			}
			seen[dir] = true
			all = append(all, dir)
		}
	}
	return strings.Join(all, string(os.PathListSeparator))
}

// askShell は、ログインシェルにPATHを聞く。flags は "-ilc"（設定を全部読む）か "-lc"。5秒で諦める。
func askShell(shell, flags string) (string, bool) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, shell, flags, "printf '%s%s%s' "+pathMark+` "$PATH" `+pathMark)
	// 設定が子を残しても、出力を待ち続けない
	cmd.WaitDelay = time.Second
	out, err := cmd.Output()
	if err != nil && len(out) == 0 {
		return "", false
	}
	return pathFrom(string(out))
}

// usualPlaces は、道具がよく置かれる場所。シェルに聞けなかったときの頼り。
func usualPlaces(home string) string {
	return mergePaths(
		filepath.Join(home, ".bun", "bin"),
		filepath.Join(home, ".local", "bin"),
		filepath.Join(home, ".claude", "local"),
		"/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin",
	)
}

// findTools は、Finderから開いたときに、ターミナルと同じ場所から道具を探せるようにする。
// Finderから開いたアプリは、ターミナルのPATHを知らない。ログインシェルに聞いて、自分のPATHに足す。
// 子（本体、映すアプリを起こす役、その先のgitなど）は、このPATHを受け継ぐ。
func findTools() {
	shell := os.Getenv("SHELL")
	if shell == "" {
		shell = "/bin/zsh"
	}
	asked, ok := askShell(shell, "-ilc")
	if !ok {
		asked, ok = askShell(shell, "-lc")
	}
	home, _ := os.UserHomeDir() //nolint:errcheck // 家が分からなくても、決まった場所は探せる
	if err := os.Setenv("PATH", mergePaths(asked, os.Getenv("PATH"), usualPlaces(home))); err != nil {
		fmt.Println("道具の場所を足せない:", err)
	}
	var found, missing []string
	for _, t := range tools {
		if at, err := exec.LookPath(t); err == nil {
			found = append(found, t+"="+at)
		} else {
			missing = append(missing, t)
		}
	}
	fmt.Println("道具: シェルに聞けた", ok, "/ 見つかった", found, "/ 見つからない", missing)
}

// linkParts は、写しの部品の置き場（to）を作り直し、アプリの中の部品（from）の1つ1つへ道をつなぐ。
// 命令の置き場は、アプリの中では `_bin` という名前で入っている（点で始まる名前のフォルダーは、包むときに落ちる）。写しの側では `.bin` に戻す。
func linkParts(from, to string) error {
	parts, err := os.ReadDir(from)
	if err != nil {
		return err
	}
	if err := os.RemoveAll(to); err != nil {
		return err
	}
	if err := os.MkdirAll(to, 0o700); err != nil {
		return err
	}
	for _, part := range parts {
		name := part.Name()
		if name == "_bin" {
			name = ".bin"
		}
		if err := os.Symlink(filepath.Join(from, part.Name()), filepath.Join(to, name)); err != nil {
			return err
		}
	}
	return nil
}

// useSample は、アプリの中の見本アプリを、映す相手にする。映す相手（MIRROR）が決まっていれば何もしない。
// アプリの中は書き換えない（書き換えると、Macが「壊れている」と言う）。直せる写しを、Onecoatの自分の置き場に作って使う。
// 写しは、無いときだけ作る（前に試した直しを消さない）。部品は写さず、アプリの中の物へ道をつなぐ（アプリの場所が変わっても切れないよう、開くたびにつなぎ直す）。
func useSample(res, own string) error {
	from := filepath.Join(res, "sample", "tournament")
	if os.Getenv("MIRROR") != "" {
		return nil
	}
	if _, err := os.Stat(from); err != nil {
		return nil //nolint:nilerr // 見本アプリが入っていないアプリ。映す相手なしで開く
	}
	to := filepath.Join(own, "sample", "tournament")
	if _, err := os.Stat(to); err != nil {
		if err := os.CopyFS(to, os.DirFS(from)); err != nil {
			return err
		}
	}
	if err := linkParts(filepath.Join(res, "node_modules"), filepath.Join(to, "node_modules")); err != nil {
		return err
	}
	if err := os.Setenv("MIRROR", to); err != nil {
		return err
	}
	paths, err := os.ReadFile(filepath.Join(res, "sample", "paths"))
	if err != nil || os.Getenv("MIRROR_PATHS") != "" {
		return nil //nolint:nilerr // 並べる画面の一覧が無ければ、最初の画面だけ
	}
	return os.Setenv("MIRROR_PATHS", strings.TrimSpace(string(paths)))
}

// packed は、アプリに包んだ形で開いたときの用意をまとめて行う。開発と確かめ（CORE がある）では何もしない。
func packed() {
	if os.Getenv("CORE") != "" {
		return
	}
	findTools()
	res, err := resourcesDir()
	if err != nil {
		fmt.Println("アプリの中の場所が分からない:", err)
		return
	}
	own, err := os.UserConfigDir()
	if err != nil {
		fmt.Println("置き場が分からない:", err)
		return
	}
	if err := useSample(res, filepath.Join(own, "Onecoat")); err != nil {
		fmt.Println("見本アプリを用意できない:", err)
	}
}
