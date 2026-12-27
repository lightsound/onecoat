package main

// 外枠: 運ぶ・止める・画像を渡す・Viteと本体を見張る
import (
	"bufio"
	"context"
	"crypto/sha1"
	"encoding/hex"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"testing/fstest"
	"time"

	"github.com/egoist/mygo"
	"github.com/egoist/mygo/protocol"
)

//go:embed main.js
var js string

//go:embed stop.html
var stopHTML string

type proc struct {
	cmd *exec.Cmd
	in  io.WriteCloser
	mu  sync.Mutex
}

func (p *proc) send(s string) { p.mu.Lock(); defer p.mu.Unlock(); io.WriteString(p.in, s+"\n") }
func (p *proc) kill()         { syscall.Kill(-p.cmd.Process.Pid, syscall.SIGKILL) }

type Core struct {
	mu    sync.Mutex
	p     *proc
	chans map[int]*mygo.Channel[string]
	next  int
	acks  map[string]chan struct{}
	pong  time.Time
	done  chan struct{}
}

var Press = mygo.NewEvent[[2]string]("press")
var stopWin, win *mygo.Window
var vurl string
var vp *proc
var tell = func(string) {}
var coreCmd = strings.Fields(env("CORE", "bun core.ts"))

func env(k, d string) string { if v := os.Getenv(k); v != "" { return v }; return d }
func start(dir string, args ...string) (*proc, *bufio.Reader) {
	cmd := exec.Command(args[0], args[1:]...)
	cmd.Dir, cmd.Stderr, cmd.SysProcAttr = dir, os.Stderr, &syscall.SysProcAttr{Setpgid: true}
	in, _ := cmd.StdinPipe()
	out, _ := cmd.StdoutPipe()
	if err := cmd.Start(); err != nil { panic(err) }
	tell("+" + strconv.Itoa(cmd.Process.Pid))
	return &proc{cmd: cmd, in: in}, bufio.NewReaderSize(out, 1<<20)
}
func (c *Core) boot() {
	for {
		p, r := start(os.Getenv("SRC"), append(append([]string{}, coreCmd...), os.Getenv("REPO"), os.Getenv("DB"), env("AIMS", "300"))...)
		ok := true
		for { l, err := r.ReadString('\n'); if err != nil { ok = false; break }; if l == "ready\n" { break } }
		if ok {
			c.mu.Lock(); c.p, c.pong, c.done = p, time.Now(), make(chan struct{}); c.mu.Unlock()
			for {
				l, err := r.ReadString('\n')
				if err != nil { break }
				l = l[:len(l)-1]
				if l == "pong" { c.mu.Lock(); c.pong = time.Now(); c.mu.Unlock(); continue }
				id, body, _ := strings.Cut(l, "\t")
				c.mu.Lock()
				if id == "!ok" { if a := c.acks[body]; a != nil { close(a); delete(c.acks, body) }; c.mu.Unlock(); continue }
				n, _ := strconv.Atoi(id); ch := c.chans[n]
				c.mu.Unlock()
				if ch != nil { ch.Send(body) }
			}
		}
		p.cmd.Wait(); tell("-" + strconv.Itoa(p.cmd.Process.Pid))
		if !ok { time.Sleep(200 * time.Millisecond); continue }
		c.mu.Lock(); close(c.done); c.p = nil; c.chans = map[int]*mygo.Channel[string]{}; c.mu.Unlock()
	}
}
func (c *Core) cur() *proc { c.mu.Lock(); defer c.mu.Unlock(); return c.p }
func (c *Core) beat() {
	for range time.Tick(500 * time.Millisecond) {
		c.mu.Lock(); p, last := c.p, c.pong; c.mu.Unlock()
		if p == nil { continue }
		if time.Since(last) > 10*time.Second { p.kill(); continue }
		go p.send("ping")
	}
}
func (c *Core) Open(ctx context.Context, down *mygo.Channel[string]) error {
	for c.cur() == nil { time.Sleep(5 * time.Millisecond) }
	c.mu.Lock(); c.next++; id := c.next; c.chans[id] = down; p, done := c.p, c.done; c.mu.Unlock()
	if p == nil { return nil }
	p.send(strconv.Itoa(id) + "\t+"); down.Send("#" + strconv.Itoa(id))
	select { case <-ctx.Done(): p.send(strconv.Itoa(id) + "\t-"); case <-done: }
	return nil
}
func (c *Core) Up(id int, m string) { if strings.ContainsAny(m, "\n") { return }; if p := c.cur(); p != nil { p.send(strconv.Itoa(id) + "\t" + m) } }
func (c *Core) Stop(id string, tag string) float64 {
	t0 := time.Now()
	if tag == "固まる" { syscall.Kill(c.cur().cmd.Process.Pid, syscall.SIGSTOP) }
	if tag == "落ちる" { syscall.Kill(c.cur().cmd.Process.Pid, syscall.SIGKILL) }
	a := make(chan struct{}); c.mu.Lock(); c.acks[id] = a; c.mu.Unlock()
	for {
		p := c.cur()
		if p == nil { time.Sleep(2 * time.Millisecond); continue }
		c.mu.Lock(); done := c.done; c.mu.Unlock()
		go p.send("!cancel\t" + id)
		select {
		case <-a: return float64(time.Since(t0).Microseconds()) / 1000
		case <-done: time.Sleep(time.Millisecond)
		case <-time.After(300 * time.Millisecond): if c.cur() == p { kills.Add(1); p.kill(); for c.cur() == p { time.Sleep(time.Millisecond) } }
		}
	}
}
var kills atomic.Int64
func (c *Core) Kills() int64 { return kills.Load() }
// 停止の画面に「押された」と知らせる（検査用。本物では人が押す）
func (c *Core) Press(id, tag string) { Press.Emit(stopWin, [2]string{id, tag}) }
func (c *Core) Pressed(id string, page, shell float64) { Press.Emit(win, [2]string{id, fmt.Sprintf("%.1f %.1f", page, shell)}) }
func (c *Core) Cfg() string { b, _ := json.Marshal(map[string]string{"url": vurl, "mode": env("MODE", "scale"), "fw": os.Getenv("FW"), "only": os.Getenv("ONLY"), "stop": os.Getenv("STOPLIE"), "gaps": env("GAPS", "5,20,35,48,70"), "n": env("N", "6")}); return string(b) }
func (c *Core) Write(f, s string) string { os.WriteFile(os.Getenv("REPO")+"/"+f, []byte(s), 0o644); h := sha1.Sum([]byte(s)); return hex.EncodeToString(h[:])[:16] }
func (c *Core) Write2(f, s1, s2 string, gap int) string { c.Write(f, s1); time.Sleep(time.Duration(gap) * time.Millisecond); return c.Write(f, s2) }
func (c *Core) KillCore() { c.cur().kill() }
func (c *Core) Read(f string) string { b, _ := os.ReadFile(os.Getenv("REPO") + "/" + f); return string(b) }
func (c *Core) Remove(f string) { os.Remove(os.Getenv("REPO") + "/" + f) }
func (c *Core) KillVite() { vp.kill() }
func (c *Core) Log(s string) { fmt.Println(s); if s == "END" || strings.HasPrefix(s, "ERR") { if p := c.cur(); p != nil { p.kill() }; vp.kill(); os.Exit(0) } }

func main() {
	if len(os.Args) > 1 && os.Args[1] == "--guard" { guard(); return }
	if os.Getenv("NO_GUARD") == "" { startGuard() }
	c := &Core{chans: map[int]*mygo.Channel[string]{}, acks: map[string]chan struct{}{}}
	mygo.Bind(c)
	mygo.SetFrontend(fstest.MapFS{"index.html": {Data: []byte("<!doctype html><body><script src=/main.js></script></body>")}, "main.js": {Data: []byte(js)}, "stop.html": {Data: []byte(stopHTML)}})
	imgs := make([][]byte, 8)
	for i := range imgs { imgs[i] = make([]byte, 720*480*4); for j := range imgs[i] { imgs[i][j] = byte(j*7 + i*40) | 0; if j%4 == 3 { imgs[i][j] = 255 } } }
	var served atomic.Int64
	protocol.HandleFunc("shots", func(w http.ResponseWriter, r *http.Request) { w.Header().Set("content-type", "application/octet-stream"); w.Write(imgs[served.Add(1)%8]) })
	up := make(chan struct{})
	go func() { // Viteも見張る。同じ口・同じ秘密で起こし直せば、枠は自分でつなぎ直す
		ask, first := "{}", true
		for {
			p, r := start(os.Getenv("SRC")+"/..", "bun", "vite/run.ts"); vp = p; p.send(ask)
			l, _ := r.ReadString('\n')
			var u struct{ URL string `json:"url"`; Secret string `json:"secret"`; Port int `json:"port"` }
			if json.Unmarshal([]byte(l), &u) == nil && u.URL != "" { vurl = u.URL; b, _ := json.Marshal(map[string]any{"secret": u.Secret, "port": u.Port}); ask = string(b) }
			if first { first = false; close(up) }
			io.Copy(io.Discard, r); p.cmd.Wait(); tell("-" + strconv.Itoa(p.cmd.Process.Pid)); time.Sleep(50 * time.Millisecond)
		}
	}()
	<-up
	mygo.App.WhenReady(func() {
		go c.boot(); go c.beat()
		win = mygo.NewWindow(mygo.WindowOptions{Width: 1500, Height: 950, URL: "/"})
		win.Page().OnWillNavigate(func(e *mygo.NavigateEvent) { if !strings.HasPrefix(e.URL, vurl) { fmt.Println("外枠: 移動を止めた", e.URL); e.PreventDefault() } })
		win.Page().OnDidNavigate(func(u string) { fmt.Println("外枠: キャンバスが開いた", u) })
		win.Page().OnRenderProcessGone(func(r string) { fmt.Println("外枠: キャンバスのプロセスが終わった", r) })
		stopWin = mygo.NewWindow(mygo.WindowOptions{Width: 200, Height: 100, URL: "/stop.html"})
		if os.Getenv("PIDS") != "" { go func() { for c.cur() == nil { time.Sleep(10 * time.Millisecond) }; fmt.Println("PIDS", os.Getpid(), c.cur().cmd.Process.Pid, vp.cmd.Process.Pid, guardPid) }() }
	})
	if err := mygo.App.Run(); err != nil { panic(err) }
}
