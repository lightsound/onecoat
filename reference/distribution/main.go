// 配布の確認用アプリ（使い捨て）。Goの外枠が、同梱したBunの本体を裏で動かす。
package main

import (
	"bufio"
	"context"
	"embed"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/egoist/mygo"
)

//go:embed web
var web embed.FS

func say(f string, a ...any) { fmt.Fprintf(os.Stderr, f+"\n", a...) }

func main() {
	t0 := time.Now()
	mygo.App.WhenReady(func() {
		say("version %s", mygo.App.Version())
		if os.Getenv("DT_CRASH") == mygo.App.Version() { // 起動に失敗する版のまね
			say("crash"); os.Exit(3)
		}
		dir, _ := mygo.App.Path(mygo.PathResources)
		core := exec.Command(filepath.Join(dir, "bin", "core"))
		core.Stderr = os.Stderr
		in, _ := core.StdinPipe() // 外枠が落ちると閉じ、本体も終わる
		out, _ := core.StdoutPipe()
		if err := core.Start(); err != nil { log.Fatal("core: ", err) }
		_ = io.WriteCloser(in)
		line, err := bufio.NewReader(out).ReadString('\n')
		if err != nil { log.Fatal("core did not start: ", err) }
		say("core up %s after %dms", strings.TrimSpace(line), time.Since(t0).Milliseconds())
		mygo.NewWindow(mygo.WindowOptions{Title: "dist", Width: 700, Height: 400, URL: strings.TrimSpace(line)})
		if v := mygo.Updater.RolledBack(); v != "" { say("rolled back from %s", v) }
		go func() {
			if !mygo.Updater.Enabled() { say("updates off"); return }
			up, err := mygo.Updater.Check(context.Background())
			if err != nil || up == nil { say("check: up=%v err=%v", up != nil, err); return }
			say("found %s", up.Version)
			var got, all int64
			if err := up.Install(context.Background(), func(d, t int64) { got, all = d, t }); err != nil { say("install: %v", err); return }
			say("installed %s, downloaded %d of %d", up.Version, got, all)
			time.Sleep(time.Second); in.Close(); core.Wait()
			mygo.App.Relaunch()
		}()
	})
	if err := mygo.App.Run(); err != nil { log.Fatal(err) }
}
