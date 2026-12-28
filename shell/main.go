package main

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"sync/atomic"
	"syscall"

	"github.com/egoist/mygo"
	"onecoat/shell/carry"
)

// startCore は本体を起こして、見張りにつなぐ。固まった、落ちたときは、同じ命令で起こし直す（15番）。
func startCore(name string, args ...string) (*carry.Core, error) {
	return carry.Keep(func() (carry.Proc, error) { return spawnCore(name, args...) }, carry.Usual)
}

// spawnCore は本体を1つ起こす。本体が起こした子（確かめの命令、AI）も一緒に落とせるように、自分の組に入れる。
func spawnCore(name string, args ...string) (carry.Proc, error) {
	cmd := exec.Command(name, args...)
	cmd.Stderr = os.Stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	in, err := cmd.StdinPipe()
	if err != nil {
		return carry.Proc{}, err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return carry.Proc{}, err
	}
	if err := cmd.Start(); err != nil {
		return carry.Proc{}, err
	}
	pid := cmd.Process.Pid
	corePid.Store(int64(pid))
	var once sync.Once
	kill := func() {
		once.Do(func() {
			// 組ごと落とす。止まっている（固まった）相手にも効く
			if err := syscall.Kill(-pid, syscall.SIGKILL); err != nil {
				log.Print("本体を落とせない: ", err)
			}
			_ = in.Close()
			go func() { _ = cmd.Wait() }() // 終わった子を片づける
		})
	}
	return carry.Proc{In: in, Out: out, Kill: kill}, nil
}

// corePid は、今の本体の番号（確かめが、わざと固めるのに使う）。
var corePid atomic.Int64

// coreKills は、本体を落として起こし直した回数（確かめが、勝手に落としていないかを見るのに使う）。
var coreKills = func() int { return 0 }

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

// checkWindow は、確かめ用の窓の置き方。
// Mac以外: 見えない窓。Linuxでは、これで中の枠が動く。
// Mac: 見えない窓だと、中の枠が止まることが多い（GitHubが貸すMacで、5回のうち4回。docs/unverified.md の S-10）。
// 画面の外に置く形も試したが、Macが窓を画面の中へ動かし、白い窓がキャンバスにかぶさった（2026-12-28、GitHubが貸すMacの画面全体の絵で分かった）。
// そこで、画面の中に、ほぼ透明で、押しても下に通る窓として出す。人の目には入らず、Macは「出ている窓」として扱う。
// いつも手前に置くのは、キャンバスの窓の下に隠れると、隠した窓と同じに止まるため（Q33の1の答えの「人の目に入らない形」を保つ）。
func checkWindow() mygo.WindowOptions {
	o := mygo.WindowOptions{Title: "Onecoat 確かめ", Width: 1200, Height: 800, UseContentSize: true, DisableClose: true}
	// ONECOAT_NO_LOOK: 調べるときに、Macでも見えない窓にする（見た目の確かめは、たぶん動かなくなる）。この窓が下のキャンバスの描画を止めていないかを、出さずに開いた絵と比べて見分けるため
	if runtime.GOOS != "darwin" || os.Getenv("ONECOAT_NO_LOOK") != "" {
		o.Hidden = true
		return o
	}
	o.Position = &mygo.Point{X: 0, Y: 0}
	o.Opacity = checkOpacity
	o.IgnoreMouseEvents = true
	o.AlwaysOnTop = true
	o.DisableShadow = true
	o.Frameless = true
	o.DisableFocus = true
	o.DisableResize = true
	o.DisableMinimize = true
	o.DisableMaximize = true
	return o
}

// checkOpacity は、確かめ用の窓の濃さ。0 は「決めていない」の意味になり、ふつうの濃さになるので、目に見えない小さな数にする（256段の1段より薄い）。
const checkOpacity = 0.003

func main() {
	if len(os.Args) > 2 && os.Args[1] == "--echo" {
		if err := carry.Echo(os.Args[2]); err != nil {
			log.Fatal(err)
		}
		return
	}
	// 確かめ用の入口（Macの小さな試し）。配るアプリには入らない（shell/checks_on.go、checks_off.go）
	if tryArgs(os.Args) {
		return
	}
	core := &Core{mirror: newMirrorHost()}
	mygo.Bind(core)
	mygo.App.WhenReady(func() {
		if d := os.Getenv("DIST"); d != "" {
			mygo.SetFrontend(os.DirFS(d))
		}
		// アプリに包んだ形で開いたとき: 道具の場所を足し、見本アプリを用意する（子を起こす前に）
		packed()
		store, err := storePath()
		if err != nil {
			log.Fatal(err)
		}
		name, args, err := coreCommand(store)
		if err != nil {
			log.Fatal(err)
		}
		c, err := startCore(name, args...)
		if err != nil {
			log.Fatal(err)
		}
		core.carry = c
		coreKills = c.Kills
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
		check := mygo.NewWindow(checkWindow())
		fmt.Println("サイト分離（確かめ用の窓）:", siteIsolation(check.Page().NativeHandle()))
		w.OnClosed(func() { mygo.App.Quit() })
		// 本物の窓の通しの確かめ。配るアプリには入らない（最初の移動の前に呼ぶ）
		startSelftest(w, stop, check, set)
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
