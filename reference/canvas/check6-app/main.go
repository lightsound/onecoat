// 部品を直したあとに、見た目が変わった画面を見つける機能を確かめるアプリ（使い捨て）。
// 左がキャンバス、右が結果の一覧。撮影は、キャンバスの後ろに置いた窓（撮影係）で行う。通信はこのMacの中（127.0.0.1）だけ。
package main

import (
	"bytes"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	"image/jpeg"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

//go:embed web
var web embed.FS

type msg struct {
	ID     int     `json:"id"`
	HZ     int     `json:"hz"`
	DPR    float64 `json:"dpr"`
	W      int     `json:"w"`
	H      int     `json:"h"`
	Frames bool    `json:"frames"`
	Hidden bool    `json:"hidden"`
	Draw   string  `json:"draw"`
	BC     bool    `json:"bc"`
	Why    string  `json:"why"`
	Error  string  `json:"error"`
	// drawn
	Seq    int     `json:"seq"`
	Live   float64 `json:"live"`
	Number int     `json:"frames24"`
	Worst  int     `json:"worst"`
}
type check struct {
	win    *mygo.Window
	canvas *ui.Signal[*mygo.WebView]
	panel  *ui.Signal[*mygo.WebView]
	base   string   // http://127.0.0.1:port/token
	prev   []base   // 直す前の300枚
	now    *outcome // いま一覧に出している結果
	frames string   // 本物の枠だけ別のアドレスにして、サイト分離が効くようにする
	studio *studio

	mu      sync.Mutex
	id      int
	state   map[string]any
	results chan msg
	drawn   chan msg
	hellos  chan int
	gone    chan string
	text    string
	machine string
	busy    bool
}

func (c *check) set(kv ...any) {
	c.mu.Lock()
	for i := 0; i < len(kv); i += 2 {
		c.state[kv[i].(string)] = kv[i+1]
	}
	c.mu.Unlock()
}

func isolate() bool { return runtime.GOOS == "darwin" && os.Getenv("CHECK_NOISO") == "" }

// remake は、キャンバスのWebViewを捨てて作り直す。
func (c *check) remake() {
	mygo.RunOnMain(func() {
		old := c.canvas.Peek()
		v, err := c.win.NewWebView(mygo.WebViewOptions{BackgroundColor: "light-dark(#dfe1e4, #17191c)", Page: mygo.PageOptions{HighRefreshRate: true, SiteIsolation: isolate(), BackgroundThrottling: mygo.ThrottlingOff}})
		if err != nil {
			log.Print(err)
			return
		}
		v.Page().OnRenderProcessGone(func(why string) { push(c.gone, why) })
		c.canvas.Set(v)
		if old != nil {
			old.Destroy()
		}
	})
}

func (c *check) open(task, mode string) {
	drain(c.results)
	drain(c.drawn)
	drain(c.gone)
	c.mu.Lock()
	c.id++
	id := c.id
	c.mu.Unlock()
	_ = c.canvas.Peek().Page().LoadURL(fmt.Sprintf("%s/canvas.html?id=%d&task=%s&mode=%s&n=%d&frames=%s", c.base, id, task, mode, len(c.studio.pics), c.frames))
}

func drain[T any](ch chan T) {
	for {
		select {
		case <-ch:
		default:
			return
		}
	}
}

// measure は、キャンバスで1つの確かめをして結果を待つ。落ちたり終わらなかったりしたら、作り直して理由を返す。
func (c *check) measure(task, mode string, limit time.Duration) (msg, string) {
	c.remake()
	time.Sleep(300 * time.Millisecond)
	c.open(task, mode)
	t := time.After(limit)
	for {
		select {
		case m := <-c.results:
			if m.ID != c.id {
				continue
			}
			return m, m.Error
		case why := <-c.gone:
			return msg{}, "途中で落ちた（" + why + "）"
		case <-t:
			return msg{}, fmt.Sprintf("%d秒たっても終わらなかった", int(limit.Seconds()))
		}
	}
}

func (c *check) memory() int {
	var pid, gpu int
	mygo.RunOnMain(func() { p := c.canvas.Peek().Page(); pid, gpu = p.ProcessID(), p.GPUProcessID() })
	return memoryMB(pid, gpu)
}

func (c *check) serve() {
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		log.Fatal(err)
	}
	port := l.Addr().(*net.TCPAddr).Port
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	tok := hex.EncodeToString(b)
	c.base = fmt.Sprintf("http://127.0.0.1:%d/%s", port, tok)
	c.frames = fmt.Sprintf("http://localhost:%d/%s", port, tok)
	if os.Getenv("CHECK_AUTO") != "" {
		fmt.Println("URL", c.base)
	}
	files, _ := fs.Sub(web, "web")
	static := http.FileServerFS(files)
	started := time.Now()
	mux := http.NewServeMux()
	keep := func(w http.ResponseWriter, kind string) {
		w.Header().Set("Cache-Control", "max-age=31536000, immutable")
		w.Header().Set("Content-Type", kind)
	}
	const js = "text/javascript; charset=utf-8"
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		http.ServeContent(w, r, "", started, bytes.NewReader(nil))
	})
	mux.HandleFunc("GET /{file}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "max-age=3600")
		static.ServeHTTP(w, r)
	})
	mux.HandleFunc("GET /stage.js", func(w http.ResponseWriter, r *http.Request) {
		b, _ := web.ReadFile("web/stage.js")
		keep(w, js)
		_, _ = w.Write([]byte(strings.NewReplacer(`"solid-js"`, `"./vendor.js"`, `"@solidjs/web"`, `"./vendor.js"`).Replace(string(b))))
	})
	mod := func(w http.ResponseWriter, r *http.Request) {
		g := c.studio.graph
		g.mu.RLock()
		t, ok := g.blobs[strings.TrimPrefix(r.URL.Path, "/")]
		g.mu.RUnlock()
		if !ok {
			http.NotFound(w, r)
			return
		}
		keep(w, js)
		_, _ = w.Write([]byte(t))
	}
	mux.HandleFunc("GET /m/", mod)
	mux.HandleFunc("GET /e/", mod)
	mux.HandleFunc("GET /tex/{size}/{i}/{v}", func(w http.ResponseWriter, r *http.Request) {
		i, _ := strconv.Atoi(r.PathValue("i"))
		d := c.studio.data(i)
		if d == nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if r.PathValue("size") == "b" {
			_, _ = w.Write(d[:172800])
		} else {
			_, _ = w.Write(d[172800:])
		}
	})
	mux.HandleFunc("GET /shot/{side}/{i}", func(w http.ResponseWriter, r *http.Request) {
		i, _ := strconv.Atoi(r.PathValue("i"))
		px := c.shotOf(r.PathValue("side"), i)
		if px == nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "image/jpeg")
		_ = jpeg.Encode(w, &image.RGBA{Pix: px, Stride: shotW * 4, Rect: image.Rect(0, 0, shotW, shotH)}, &jpeg.Options{Quality: 92})
	})
	mux.HandleFunc("GET /api/pics", func(w http.ResponseWriter, r *http.Request) {
		since, _ := strconv.Atoi(r.URL.Query().Get("since"))
		_ = json.NewEncoder(w).Encode(c.studio.list(r.Context(), since))
	})
	mux.HandleFunc("GET /api/state", func(w http.ResponseWriter, r *http.Request) {
		c.mu.Lock()
		out, _ := json.Marshal(c.state)
		c.mu.Unlock()
		_, _ = w.Write(out)
	})
	mux.HandleFunc("POST /api/turn", func(w http.ResponseWriter, r *http.Request) { c.studio.turnOf(w, r) })
	mux.HandleFunc("POST /api/{what}", func(w http.ResponseWriter, r *http.Request) {
		var raw json.RawMessage
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<21)).Decode(&raw)
		switch r.PathValue("what") {
		case "rendered":
			var m rendered
			if json.Unmarshal(raw, &m) == nil {
				c.studio.gotRendered(m)
			}
		case "beat":
			var m beat
			if json.Unmarshal(raw, &m) == nil {
				c.studio.gotBeat(m)
			}
		case "oops":
			log.Printf("画面の中の失敗: %s", raw)
		case "hello":
			push(c.hellos, 1)
		case "result":
			var m msg
			_ = json.Unmarshal(raw, &m)
			push(c.results, m)
		case "drawn":
			var m struct {
				Seq    *int    `json:"seq"`
				Worst  int     `json:"worst"`
				Live   float64 `json:"live"`
				Frames int     `json:"frames"`
			}
			_ = json.Unmarshal(raw, &m)
			d := msg{Seq: -1, Worst: m.Worst, Live: m.Live, Number: m.Frames}
			if m.Seq != nil {
				d.Seq = *m.Seq
			}
			push(c.drawn, d)
		case "cmd":
			var kv map[string]string
			_ = json.Unmarshal(raw, &kv)
			c.command(kv)
		}
	})
	srv := &http.Server{Handler: http.StripPrefix("/"+tok, mux)}
	go func() { log.Print(srv.Serve(l)) }()
	// 撮影係は順番待ちで接続をつかんだままになる。WebKitは1つの宛先に6本までしかつながないので、1人ずつ別の宛先にする
	for k := range crewMax {
		if lk, err := net.Listen("tcp4", "127.0.0.1:0"); err == nil {
			c.studio.homes[k] = fmt.Sprintf("http://127.0.0.1:%d/%s", lk.Addr().(*net.TCPAddr).Port, tok)
			go func() { _ = srv.Serve(lk) }()
		} else {
			log.Fatal(err)
		}
	}
	if l6, err := net.Listen("tcp6", fmt.Sprintf("[::1]:%d", port)); err == nil {
		go func() { _ = srv.Serve(l6) }()
	}
}

func push[T any](ch chan T, v T) {
	select {
	case ch <- v:
	default:
	}
}

func (c *check) command(kv map[string]string) {
	switch kv["cmd"] {
	case "look": // 見くらべる画面を替える。空なら閉じる
		c.lookAt(kv["i"], kv["card"])
	case "copy":
		c.mu.Lock()
		t := c.text
		c.mu.Unlock()
		mygo.Clipboard.WriteText(t)
	case "start", "edit":
		c.mu.Lock()
		busy := c.busy
		c.busy = true
		c.mu.Unlock()
		if busy {
			return
		}
		go func() {
			if kv["cmd"] == "start" {
				c.run()
			} else {
				c.handEdit(kv["part"], kv["spoil"] == "1")
			}
			c.idle()
		}()
	}
}

func (c *check) idle() { c.mu.Lock(); c.busy = false; c.mu.Unlock() }

func main() {
	if len(os.Args) > 1 && os.Args[1] == probeArg {
		runtime.LockOSThread()
		probe()
		return
	}
	g, err := loadGraph(mustSub(web, "web"))
	if err != nil {
		log.Fatal(err)
	}
	tryBlood()
	c := &check{canvas: ui.NewSignal[*mygo.WebView](nil), panel: ui.NewSignal[*mygo.WebView](nil),
		state:   map[string]any{"phase": "run", "step": "準備しています", "note": "", "progress": 0.0},
		results: make(chan msg, 4), drawn: make(chan msg, 1024), hellos: make(chan int, 16), gone: make(chan string, 4)}
	c.studio = newStudio(g)
	c.serve()
	if runtime.GOOS == "darwin" {
		c.studio.front = func() { c.win.ShowInactive() } // ほかのアプリを使っていても、割り込まない
	}
	mygo.App.WhenReady(func() {
		mygo.RawCapture(true, 0)
		c.win = mygo.NewWindow(mygo.WindowOptions{Title: "変化チェックの確認 6", Width: 1440, Height: 900, MinWidth: 1000, MinHeight: 640,
			Content: ui.View(func() {
				ui.Row().Style(s.Width(s.Fill), s.Height(s.Fill), s.Align(s.Stretch)).Children(func() {
					ui.Dynamic(func() {
						if v := c.canvas.Get(); v != nil {
							ui.WebView(v).Style(s.Grow(1))
						}
					})
					ui.Dynamic(func() {
						if v := c.panel.Get(); v != nil {
							ui.WebView(v).Style(s.Width(380))
						}
					})
				})
			})})
		p, err := c.win.NewWebView(mygo.WebViewOptions{URL: c.base + "/panel.html", Page: mygo.PageOptions{HighRefreshRate: true, BackgroundThrottling: mygo.ThrottlingOff}})
		if err != nil {
			log.Fatal(err)
		}
		c.panel.Set(p)
		c.remake()
		_ = c.canvas.Peek().Page().LoadURL(c.base + "/canvas.html?task=blank&n=1")
		c.win.OnClosed(func() { mygo.App.Quit() })
		go func() { time.Sleep(1500 * time.Millisecond); c.command(map[string]string{"cmd": "start"}) }() // 開いたら自動で始める
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}

func mustSub(f fs.FS, dir string) fs.FS {
	d, err := fs.Sub(f, dir)
	if err != nil {
		log.Fatal(err)
	}
	return d
}
