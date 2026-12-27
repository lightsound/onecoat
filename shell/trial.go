//go:build selftest

package main

// Macで1回動かせば結果が分かる、小さな試し（docs/unverified.md の M-1 と、その仲間）。
// 使い方: 外枠の実行ファイルに --try を付けて動かす。窓が4回、数秒ずつ開いて閉じ、結果の文が出る。
// 見ること:
//   - 窓の中に、別の住所（http://127.0.0.1 と http://localhost）の画面を映せるか
//   - その1枚をわざと固まらせたとき、ほかの1枚と、窓の画面そのものが動き続けるか（サイト分離）
//     サイト分離を「入れない」「最初の移動の前に入れる」「映したあとに入れて読み直す」の3通りで比べる
//   - 2枚が同じ住所のとき（本物では、1つのVite+が全部の画面を出す）と、名前だけ違う住所（a.localhost と b.localhost）のときも、
//     1枚が固まってほかが動くか。枠の住所の決め方（mirror/host.mjs）を、この結果で決める
//   - WebGPUが使えるか、画素のまま撮れるか
// Onecoat本体の動きは変えない。

import (
	"bytes"
	"context"
	"crypto/sha1" //nolint:gosec // WebSocketの決まりの計算
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"testing/fstest"
	"time"

	"github.com/egoist/mygo"
)

// 窓の画面。映した2枚から届く知らせを数える
const trialHost = `<!doctype html><meta charset="utf-8"><title>Onecoat 試し</title>
<body style="font:14px system-ui;margin:12px">Onecoatの試し。数秒で自動で閉じます。<div id="frames"></div>
<script>
window.counts={a:0,b:0};window.talk=[];
addEventListener("message",e=>{if(e.data==="a"||e.data==="b")window.counts[e.data]++;else if(typeof e.data==="string"&&e.data.startsWith("talk:"))window.talk.push(e.data.slice(5))});
window.start=(a,b)=>{for(const u of [a,b]){const f=document.createElement("iframe");f.src=u;f.width=400;f.height=200;document.getElementById("frames").append(f)}};
window.hang=()=>{document.querySelector("iframe").contentWindow.postMessage("hang","*")};
</script>`

// 映される画面。0.1秒ごとに親へ知らせ、"hang" が届いたら固まる
// 絵に写ったかを色で見分けられるよう、a は赤、b は青にする（NAME と COLOR を入れ替えて使う）
const trialFrame = `<!doctype html><meta charset="utf-8"><body style="font:14px system-ui;margin:0;background:COLOR">映した画面 NAME<script>
setInterval(()=>parent.postMessage("NAME","*"),100);
addEventListener("message",e=>{if(e.data==="hang"){for(;;){}}});
if("NAME"==="b"){
const say=(w)=>parent.postMessage("talk:"+w,"*");
try{const s=new WebSocket("ws://"+location.host+"/ws");s.onopen=()=>say("ws-open");s.onmessage=()=>say("ws-msg");s.onerror=()=>say("ws-error");s.onclose=(e)=>say("ws-close-"+e.code)}catch(e){say("ws-throw")}
try{const es=new EventSource("/sse");es.onmessage=()=>{say("sse-msg");es.close()};es.onerror=()=>say("sse-error")}catch(e){say("sse-throw")}
fetch("/b").then(r=>say("fetch-"+r.status),()=>say("fetch-error"));
}
</script>`

var trialOrders = []string{"off", "before", "after", "same", "sub"}

// trialEarly は、サイト分離を最初の移動の前に入れる順番か。
func trialEarly(order string) bool { return order == "before" || order == "same" || order == "sub" }

// trialPair は、映す2枚の住所。
func trialPair(order string, port int) (a, b string) {
	switch order {
	case "same": // 2枚とも同じサイト
		return fmt.Sprintf("http://127.0.0.1:%d/a", port), fmt.Sprintf("http://127.0.0.1:%d/b", port)
	case "sub": // 名前の頭だけ違う
		return fmt.Sprintf("http://a.localhost:%d/a", port), fmt.Sprintf("http://b.localhost:%d/b", port)
	}
	// 別々のサイト（127.0.0.1 と localhost）
	return fmt.Sprintf("http://127.0.0.1:%d/a", port), fmt.Sprintf("http://localhost:%d/b", port)
}

type trialResult struct {
	Order    string `json:"order"`    // サイト分離をいつ入れたか
	Set      string `json:"set"`      // 入れた結果（on / refused / absent / unsupported / "-"）
	Frames   bool   `json:"frames"`   // 別の住所の2枚が映って動いたか
	HostLive bool   `json:"hostLive"` // 1枚が固まったあと、窓の画面が返事をしたか
	PeerLive bool   `json:"peerLive"` // 1枚が固まったあと、もう1枚が動き続けたか
	Hung     bool   `json:"hung"`     // 固まらせた1枚が、本当に止まったか
	GPU      string `json:"gpu"`      // webgpu / no-adapter / none
	Pixels   string `json:"pixels"`   // 画素のまま撮った結果
	Talk     string `json:"talk"`     // 枠の中から、自分のサーバーへ知らせの道（WebSocketなど）を開けたか
	Shots    string `json:"shots"`    // 3つの撮り方で、枠の中（赤と青）が写った画素の数
	Note     string `json:"note"`
}

// trialAll は、順番ごとに自分を子として起こし直し、結果をまとめて出す（1つが落ちても、ほかの結果は残る）。
func trialAll() int {
	exe, err := os.Executable()
	if err != nil {
		fmt.Println("試せない:", err)
		return 1
	}
	var lines []string
	for _, order := range trialOrders {
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		out, err := exec.CommandContext(ctx, exe, "--try-one", order).CombinedOutput()
		cancel()
		line := "結果なし"
		for l := range strings.SplitSeq(string(out), "\n") {
			if after, ok := strings.CutPrefix(l, "TRIAL "); ok {
				line = after
			}
		}
		if line == "結果なし" && err != nil {
			line = fmt.Sprintf(`{"order":%q,"note":%q}`, order, "途中で落ちた: "+err.Error()+" / "+lastBytes(out, 300))
		}
		lines = append(lines, line)
	}
	report := trialReport(lines)
	fmt.Println(report)
	if to := os.Getenv("TRIAL_OUT"); to != "" {
		if err := os.WriteFile(to, []byte(report+"\n"), 0o600); err != nil {
			fmt.Println("結果を書けない:", err)
			return 1
		}
	}
	if why := trialVerdict(runtime.GOOS, lines); why != "" {
		fmt.Println("試しでだめ:", why)
		return 1
	}
	return 0
}

// trialVerdict は、Macで「1枚が固まってもほかを守る仕組み」が効かなくなっていたら、その理由を返す（効いていれば空）。
// 見るのは、Onecoatが使う形（最初の移動の前に入れる。名前の頭だけ違う住所）の結果。Mac以外では見ない。
func trialVerdict(goos string, lines []string) string {
	if goos != "darwin" {
		return ""
	}
	for _, l := range lines {
		var r trialResult
		if err := json.Unmarshal([]byte(l), &r); err != nil || r.Order != "sub" {
			continue
		}
		switch {
		case r.Set != "on":
			return "サイト分離が入らない（" + r.Set + "）" + r.Note
		case !r.Frames:
			return "サイト分離を入れると、枠が映らない。" + r.Note
		case !r.Hung:
			return "固まらせたはずの枠が止まっていない（試しが成り立っていない）"
		case !r.HostLive:
			return "1枚が固まると、窓の画面も固まった"
		case !r.PeerLive:
			return "1枚が固まると、もう1枚も固まった"
		}
		return ""
	}
	return "Onecoatが使う形（sub）の結果が無い"
}

func lastBytes(b []byte, n int) string {
	if len(b) > n {
		b = b[len(b)-n:]
	}
	return strings.TrimSpace(string(b))
}

// trialReport は、機械の結果を、人が読める文にする。
func trialReport(lines []string) string {
	yes := func(b bool) string {
		if b {
			return "はい"
		}
		return "いいえ"
	}
	name := map[string]string{
		"off": "サイト分離を入れない（比べる相手）", "before": "最初の移動の前に入れる", "after": "映したあとに入れて、読み直す",
		"same": "前に入れる。2枚とも同じ住所（127.0.0.1）", "sub": "前に入れる。名前の頭だけ違う住所（a.localhost と b.localhost）",
	}
	var b strings.Builder
	b.WriteString("Onecoat の試しの結果\n")
	for _, l := range lines {
		var r trialResult
		if err := json.Unmarshal([]byte(l), &r); err != nil {
			fmt.Fprintf(&b, "\n読めない結果: %s\n", l)
			continue
		}
		fmt.Fprintf(&b, "\n■ %s\n", name[r.Order])
		if r.Note != "" {
			fmt.Fprintf(&b, "  メモ: %s\n", r.Note)
		}
		fmt.Fprintf(&b, "  サイト分離の設定: %s\n", r.Set)
		fmt.Fprintf(&b, "  別の住所の画面を2枚映せた: %s\n", yes(r.Frames))
		if r.Frames {
			fmt.Fprintf(&b, "  固まらせた1枚は止まった: %s\n", yes(r.Hung))
			fmt.Fprintf(&b, "  窓の画面は動き続けた: %s\n", yes(r.HostLive))
			fmt.Fprintf(&b, "  もう1枚は動き続けた: %s\n", yes(r.PeerLive))
		}
		if r.GPU != "" {
			fmt.Fprintf(&b, "  WebGPU: %s\n", r.GPU)
		}
		if r.Talk != "" {
			fmt.Fprintf(&b, "  枠の中から知らせの道を開けたか: %s\n", r.Talk)
		}
		if r.Shots != "" {
			fmt.Fprintf(&b, "  枠の中が絵に写るか（赤と青の画素の数）: %s\n", r.Shots)
		}
		if r.Pixels != "" {
			fmt.Fprintf(&b, "  画素のまま撮る: %s\n", r.Pixels)
		}
	}
	b.WriteString("\n機械用:\n" + strings.Join(lines, "\n"))
	return b.String()
}

// trialSockets は、代わりのアプリに届いた WebSocket のつなぎの数。
var trialSockets atomic.Int32

// trialSocket は、WebSocket のつなぎを受けて、ひとこと送る（枠の中から知らせの道が開くかを見るだけ。部品は使わない）。
func trialSocket(w http.ResponseWriter, q *http.Request) {
	trialSockets.Add(1)
	hj, ok := w.(http.Hijacker)
	if !ok {
		return
	}
	conn, _, err := hj.Hijack()
	if err != nil {
		return
	}
	sum := sha1.Sum([]byte(q.Header.Get("Sec-WebSocket-Key") + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")) //nolint:gosec // WebSocketの決まりの計算
	_, _ = conn.Write([]byte("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + base64.StdEncoding.EncodeToString(sum[:]) + "\r\n\r\n"))
	_, _ = conn.Write([]byte{0x81, 2, 'h', 'i'})
	time.Sleep(3 * time.Second)
	_ = conn.Close()
}

// trialOne は、1つの順番を、本物の窓で試す。結果は "TRIAL {…}" の1行で出す。
func trialOne(order string) {
	// 映すアプリの代わり。本物では、映すリポジトリのVite+がここに当たる（Onecoatの連絡用の口ではない）
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		trialEnd(trialResult{Order: order, Note: "代わりのアプリを起こせない: " + err.Error()})
	}
	mux := http.NewServeMux()
	for _, n := range []string{"a", "b"} {
		mux.HandleFunc("/"+n, func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			color := map[string]string{"a": "#d02020", "b": "#2040d0"}[n]
			_, _ = w.Write([]byte(strings.ReplaceAll(strings.ReplaceAll(trialFrame, "NAME", n), "COLOR", color)))
		})
	}
	mux.HandleFunc("/ws", trialSocket)
	mux.HandleFunc("/sse", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		_, _ = w.Write([]byte("data: hello\n\n"))
	})
	go func() { _ = http.Serve(ln, mux) }()
	port := ln.Addr().(*net.TCPAddr).Port
	// a.localhost のような名前は、IPv6の自分（::1）を指すことがある。同じ番号で、そちらでも待つ（無理なら、IPv4だけ）
	if ln6, err := net.Listen("tcp", fmt.Sprintf("[::1]:%d", port)); err == nil {
		go func() { _ = http.Serve(ln6, mux) }()
	}

	mygo.App.WhenReady(func() {
		mygo.SetFrontend(fstest.MapFS{"index.html": {Data: []byte(trialHost)}})
		opts := mygo.WindowOptions{Width: 900, Height: 560, Title: "Onecoat 試し"}
		if !trialEarly(order) {
			opts.URL = "/"
		}
		w := mygo.NewWindow(opts)
		go trialRun(w, order, port)
	})
	if err := mygo.App.Run(); err != nil {
		trialEnd(trialResult{Order: order, Note: "窓を開けない: " + err.Error()})
	}
}

func trialEnd(r trialResult) {
	b, err := json.Marshal(r)
	if err != nil {
		fmt.Println("TRIAL", fmt.Sprintf(`{"order":%q,"note":"結果を文にできない"}`, r.Order))
		os.Exit(1)
	}
	fmt.Println("TRIAL", string(b))
	os.Exit(0)
}

// evalIn は、画面でJavaScriptを動かし、wait までに返事が無ければ ok=false（画面が固まっている）。
func evalIn(p *mygo.Page, wait time.Duration, js string) (v string, ok bool) {
	got := make(chan string, 1)
	go func() {
		s, err := mygo.EvalAs[string](p, js)
		if err != nil {
			s = "ERR " + err.Error()
		}
		got <- s
	}()
	select {
	case s := <-got:
		return s, !strings.HasPrefix(s, "ERR ")
	case <-time.After(wait):
		return "", false
	}
}

func trialCounts(p *mygo.Page, wait time.Duration) (a, b int, ok bool) {
	s, ok := evalIn(p, wait, `return JSON.stringify(window.counts||null)`)
	if !ok {
		return 0, 0, false
	}
	var c struct{ A, B int }
	if err := json.Unmarshal([]byte(s), &c); err != nil {
		return 0, 0, false
	}
	return c.A, c.B, true
}

func trialSet(p *mygo.Page) string {
	set := "no-view"
	mygo.RunOnMain(func() { set = siteIsolation(p.NativeHandle()) })
	return set
}

func trialReady(p *mygo.Page) bool {
	for range 100 {
		if s, ok := evalIn(p, 2*time.Second, `return typeof window.start`); ok && s == "function" {
			return true
		}
		time.Sleep(100 * time.Millisecond)
	}
	return false
}

func trialRun(w *mygo.Window, order string, port int) {
	p := w.Page()
	r := trialResult{Order: order, Set: "-"}
	if trialEarly(order) {
		r.Set = trialSet(p)
		if err := p.LoadURL("/"); err != nil {
			r.Note = "窓の画面を開けない: " + err.Error()
			trialEnd(r)
		}
	}
	if !trialReady(p) {
		r.Note = "窓の画面が出ない"
		trialEnd(r)
	}
	if order == "after" {
		r.Set = trialSet(p)
		p.Reload()
		time.Sleep(500 * time.Millisecond)
		if !trialReady(p) {
			r.Note = "読み直したあと、窓の画面が出ない"
			trialEnd(r)
		}
	}
	if s, ok := evalIn(p, 5*time.Second, `return navigator.gpu ? ((await navigator.gpu.requestAdapter()) ? "webgpu" : "no-adapter") : "none"`); ok {
		r.GPU = s
	}
	ua, ub := trialPair(order, port)
	start := fmt.Sprintf(`window.start(%q,%q); return "ok"`, ua, ub)
	if _, ok := evalIn(p, 5*time.Second, start); !ok {
		r.Note = "映す命令が通らない"
		trialEnd(r)
	}
	for range 80 {
		if a, b, ok := trialCounts(p, 2*time.Second); ok && a > 3 && b > 3 {
			r.Frames = true
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	if !r.Frames {
		r.Note = "別の住所の画面が映らない、または親に知らせが届かない"
		trialEnd(r)
	}
	time.Sleep(time.Second)
	if s, ok := evalIn(p, 2*time.Second, `return (window.talk||[]).join(" ")`); ok {
		r.Talk = fmt.Sprintf("%s / サーバーに届いたつなぎ %d", s, trialSockets.Load())
	}
	if order == "off" {
		r.Pixels = trialPixels(p)
	}
	if order == "off" || order == "sub" {
		r.Shots = trialShots(w)
	}
	// 返事は待たない。分離が効いていないと、この命令の返事ごと窓の画面が固まる
	evalIn(p, time.Second, `window.hang(); return "ok"`)
	time.Sleep(1500 * time.Millisecond)
	a1, b1, ok1 := trialCounts(p, 4*time.Second)
	time.Sleep(time.Second)
	a2, b2, ok2 := trialCounts(p, 4*time.Second)
	r.HostLive = ok1 && ok2
	r.PeerLive = r.HostLive && b2 > b1
	r.Hung = !r.HostLive || a2 == a1
	trialEnd(r)
}

// countColors は、絵の中の、赤い枠（a）と青い枠（b）の色の画素を数える。
func countColors(img image.Image) (red, blue int) {
	bd := img.Bounds()
	for y := bd.Min.Y; y < bd.Max.Y; y++ {
		for x := bd.Min.X; x < bd.Max.X; x++ {
			r, g, b, _ := img.At(x, y).RGBA()
			switch {
			case r>>8 > 170 && g>>8 < 90 && b>>8 < 90:
				red++
			case b>>8 > 170 && r>>8 < 90 && g>>8 < 120:
				blue++
			}
		}
	}
	return red, blue
}

func countPNG(data []byte, err error) string {
	if err != nil {
		return "撮れない: " + err.Error()
	}
	img, err := png.Decode(bytes.NewReader(data))
	if err != nil {
		return "読めない: " + err.Error()
	}
	red, blue := countColors(img)
	return fmt.Sprintf("赤 %d 青 %d（全体 %d×%d）", red, blue, img.Bounds().Dx(), img.Bounds().Dy())
}

// trialShots は、枠の中（別の箱で動く画面）が絵に写るかを、3つの撮り方で見る。
// 窓の絵（MyGoの CapturePage）、画素のまま（Onecoat自身の capturePixels）、画面全体（Macの screencapture。人の目に見えている物に近い）。
func trialShots(w *mygo.Window) string {
	said := "窓の絵: " + countPNG(w.CapturePage())
	type raw struct {
		pix  []byte
		w, h int
		err  error
	}
	got := make(chan raw, 1)
	mygo.RunOnMain(func() {
		capturePixels(w.Page().NativeHandle(), 720, func(pix []byte, pw, ph int, err error) { got <- raw{pix, pw, ph, err} })
	})
	select {
	case s := <-got:
		if s.err != nil {
			said += " / 画素のまま: 撮れない " + s.err.Error()
			break
		}
		// 色の並びは BGRA か RGBA。どちらでも、赤と青が入れ替わるだけなので、合わせた数を出す
		n := 0
		for i := 0; i+3 < len(s.pix); i += 4 {
			x, g, z := s.pix[i], s.pix[i+1], s.pix[i+2]
			if g < 120 && ((x > 170 && z < 90) || (z > 170 && x < 90)) {
				n++
			}
		}
		said += fmt.Sprintf(" / 画素のまま: 赤と青 %d（全体 %d×%d）", n, s.w, s.h)
	case <-time.After(5 * time.Second):
		said += " / 画素のまま: 返事が無い"
	}
	if runtime.GOOS == "darwin" {
		file := filepath.Join(os.TempDir(), fmt.Sprintf("onecoat-try-%d.png", os.Getpid()))
		out, err := exec.Command("screencapture", "-x", file).CombinedOutput()
		if err != nil {
			said += " / 画面全体: 撮れない " + lastBytes(out, 120) + " " + err.Error()
		} else {
			said += " / 画面全体: " + countPNG(os.ReadFile(file))
			if err := os.Remove(file); err != nil {
				said += "（片づけられない）"
			}
		}
	}
	return said
}

// trialPixels は、画素のまま撮れるかと、かかった時間を見る。
func trialPixels(p *mygo.Page) string {
	type shot struct {
		w, h, lit int
		err       error
	}
	got := make(chan shot, 1)
	t0 := time.Now()
	mygo.RunOnMain(func() {
		capturePixels(p.NativeHandle(), 720, func(pix []byte, w, h int, err error) {
			lit := 0
			for i := 0; i+3 < len(pix); i += 4 {
				if pix[i] > 128 {
					lit++
				}
			}
			got <- shot{w, h, lit, err}
		})
	})
	select {
	case s := <-got:
		if s.err != nil {
			return "できない: " + s.err.Error()
		}
		return fmt.Sprintf("できた %d×%d、%dミリ秒、明るい画素 %d", s.w, s.h, time.Since(t0).Milliseconds(), s.lit)
	case <-time.After(5 * time.Second):
		return "返事が無い"
	}
}
