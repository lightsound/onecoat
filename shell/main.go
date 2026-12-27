package main

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"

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
	// Macで1回動かす小さな試し（shell/trial.go）
	if len(os.Args) > 1 && os.Args[1] == "--try" {
		os.Exit(trialAll())
	}
	if len(os.Args) > 2 && os.Args[1] == "--try-one" {
		trialOne(os.Args[2])
		return
	}
	core := &Core{mirror: newMirrorHost()}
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
		// 映すアプリ。今は MIRROR に場所を書く（選ぶ画面は、まだ無い）
		core.mirror.start(os.Getenv("MIRROR"))
		// 1枚が固まってもほかを守る仕組みを、最初の移動の前に入れる（Macだけ。この順番でだけ効く。shell/trial.go の試し）
		w := mygo.NewWindow(mygo.WindowOptions{Width: 1200, Height: 800})
		set := siteIsolation(w.Page().NativeHandle())
		fmt.Println("サイト分離:", set)
		// 止めるボタンの窓。キャンバスの窓とは別の画面枠なので、キャンバスが固まっても押せる（2番）。
		// 小さく、いつも手前に置く。自分だけでは閉じられず、キャンバスの窓を閉じると一緒に閉じる
		stop := mygo.NewWindow(mygo.WindowOptions{Title: "Onecoat 止める", Width: 240, Height: 130, UseContentSize: true, Position: &mygo.Point{X: 40, Y: 60}, AlwaysOnTop: true, DisableResize: true, DisableClose: true, DisableMaximize: true, DisableFullScreen: true})
		// 確かめ用の窓。人には見せない。直した画面を元の大きさで開き直して、見た目を調べる（11番）。キャンバスの窓とは別の画面枠
		check := mygo.NewWindow(mygo.WindowOptions{Title: "Onecoat 確かめ", Width: 1200, Height: 800, UseContentSize: true, Hidden: true, DisableClose: true})
		fmt.Println("サイト分離（確かめ用の窓）:", siteIsolation(check.Page().NativeHandle()))
		w.OnClosed(func() { mygo.App.Quit() })
		if os.Getenv("SELFTEST") != "" {
			// Macで入らなくなったら、自動の確かめを落とす（気づかないまま、1枚が固まると全部固まる形に戻らないように）
			if runtime.GOOS == "darwin" && set != "on" {
				fmt.Println("通しでだめ: サイト分離が入らない（" + set + "）")
				os.Exit(1)
			}
			// 読み込みが終わった知らせを、最初の移動の前から聞いておく
			loaded := make(chan struct{}, 16)
			w.Page().OnDidFinishLoad(func() { loaded <- struct{}{} })
			go selftest(w, loaded, stop)
		}
		if err := w.Page().LoadURL("/"); err != nil {
			log.Fatal(err)
		}
		if err := stop.Page().LoadURL("/?window=stop"); err != nil {
			log.Fatal(err)
		}
		if err := check.Page().LoadURL("/?window=check"); err != nil {
			log.Fatal(err)
		}
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
