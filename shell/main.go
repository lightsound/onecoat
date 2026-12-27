package main

import (
	"log"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/egoist/mygo"
	"onecoat/shell/carry"
)

func startCore(name string, args ...string) (*carry.Core, error) {
	cmd := exec.Command(name, args...)
	cmd.Stderr = os.Stderr
	in, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	return carry.New(in, out), nil
}

// storePath は記録のファイルの場所。STORE があればそれを使う（確かめは、毎回ちがう一時の場所を渡す）。
func storePath() (string, error) {
	if s := os.Getenv("STORE"); s != "" {
		return s, nil
	}
	dir, err := os.UserConfigDir() // Macでは ~/Library/Application Support
	if err != nil {
		return "", err
	}
	dir = filepath.Join(dir, "Onecoat")
	return filepath.Join(dir, "store.db"), os.MkdirAll(dir, 0o700)
}

// corePath は本体の場所。CORE があればそれ（開発と確かめ）、なければアプリの中（実行ファイルの隣の ../Resources/core.js）。
// アプリに包んだ形は、まだ一度も作っていない（段階1の「包む」で確かめる）。
func corePath() (string, error) {
	if c := os.Getenv("CORE"); c != "" {
		return c, nil
	}
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return filepath.Join(filepath.Dir(exe), "..", "Resources", "core.js"), nil
}

func main() {
	if len(os.Args) > 2 && os.Args[1] == "--echo" {
		if err := carry.Echo(os.Args[2]); err != nil {
			log.Fatal(err)
		}
		return
	}
	core := &Core{}
	mygo.Bind(core)
	mygo.App.WhenReady(func() {
		if d := os.Getenv("DIST"); d != "" {
			mygo.SetFrontend(os.DirFS(d))
		}
		store, err := storePath()
		if err != nil {
			log.Fatal(err)
		}
		corePath, err := corePath()
		if err != nil {
			log.Fatal(err)
		}
		c, err := startCore("bun", corePath, store)
		if err != nil {
			log.Fatal(err)
		}
		core.carry = c
		w := mygo.NewWindow(mygo.WindowOptions{Width: 1200, Height: 800, URL: "/"})
		if os.Getenv("SELFTEST") != "" {
			go selftest(w)
		}
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
