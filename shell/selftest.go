//go:build selftest

package main

import (
	"bytes"
	"crypto/sha1" //nolint:gosec // 守りのためではなく、同じ中身かを見分けるための指紋
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"

	"github.com/egoist/mygo"
)

const ask = `
const until=async(f)=>{for(let i=0;i<200;i++){const v=f();if(v)return v;await new Promise(r=>setTimeout(r,25))}return null};
const cards=()=>[...document.querySelectorAll("article")].map(a=>a.innerText);
const area=await until(()=>document.querySelector("textarea")); if(!area) return "欄がない";
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(area,"角を丸く");area.dispatchEvent(new InputEvent("input",{bubbles:true}));
await new Promise(r=>setTimeout(r,30)); document.querySelector("form button").click();
const undo=await until(()=>[...document.querySelectorAll("article button")].find(b=>b.textContent==="戻す")); if(!undo) return "返事が来ない "+cards();
undo.click(); if(!await until(()=>cards()[0]?.includes("戻しました"))) return "戻らない "+cards();
return cards().length===1?"ok":"枚数が違う "+cards().length;`

const again = `
for(let i=0;i<200;i++){const a=[...document.querySelectorAll("article")];if(a.length===1&&a[0].innerText.includes("戻しました"))return "ok";await new Promise(r=>setTimeout(r,25))}
return "開き直すと消える "+document.body.innerText;`

// selftest は、本物の窓で頼み、返事、「戻す」、開き直しを1回通す。だめなら終了コード1。
// 読み込みの途中で画面に聞くと、Macでは「答える前にページが移った」で落ちる。読み込みが終わるのを待ってから聞く。
func selftest(w *mygo.Window, loaded <-chan struct{}, stop, check *mygo.Window) {
	for _, js := range []string{ask, again} {
		if !waitLoaded(w, loaded) {
			fmt.Println("通しでだめ: 画面の読み込みが終わらない")
			os.Exit(1)
		}
		v, err := mygo.EvalAs[string](w.Page(), js)
		if err != nil || v != "ok" {
			fmt.Println("通しでだめ:", v, err)
			os.Exit(1)
		}
		w.Page().Reload()
	}
	if !waitLoaded(w, loaded) {
		fmt.Println("通しでだめ: 開き直した画面の読み込みが終わらない")
		os.Exit(1)
	}
	// 窓の絵を撮り、キャンバスに画面の四角が出ているかを見る（画面のテストは通るのに、本物の窓では真っ黒だったことがある）
	time.Sleep(time.Second)
	shot, err := w.CapturePage()
	if err != nil {
		fmt.Println("絵を撮れない:", err)
		os.Exit(1)
	}
	// SHOT があれば、その絵を残す（クラウドで作るとき、人に見せる絵になる）
	if to := os.Getenv("SHOT"); to != "" {
		if err := os.WriteFile(to, shot, 0o600); err != nil {
			fmt.Println("絵を残せない:", err)
			os.Exit(1)
		}
	}
	wide, err := mygo.EvalAs[float64](w.Page(), "return window.innerWidth")
	if err != nil {
		fmt.Println("窓の幅がわからない:", err)
		os.Exit(1)
	}
	if why := canvasShows(shot, wide); why != "" {
		fmt.Println("通しでだめ:", why)
		os.Exit(1)
	}
	// どのアプリを映していても使える見方（SELFTEST_FRAMES=any）: 枠が置かれ、その中でアプリが動いているか。見本アプリを包んだ形で見るのに使う
	if os.Getenv("SELFTEST_FRAMES") == "any" {
		n, answered := anyFrames(w)
		fmt.Println("枠:", n, "枚（中のアプリが動いて、コードの指紋を名乗ったのは", answered, "枚）")
		if n == 0 || answered < n {
			fmt.Println("通しでだめ: 枠が無いか、中のアプリが動いていない枠がある")
			fmt.Println(frameClues(w))
			os.Exit(1)
		}
		// SELFTEST_AI_SAYS=文: 1枚目の枠のどこかを指して頼み、返事にその文が出るかを見る（AIへのつなぎを、窓ごと確かめる。代役のAIに決まった返事をさせて使う）
		if want := os.Getenv("SELFTEST_AI_SAYS"); want != "" {
			if why := aiSays(w, want); why != "" {
				fmt.Println("通しでだめ:", why)
				os.Exit(1)
			}
		}
	}
	// 確かめ用アプリ（mirror/fixture）を映しているときは、枠が並び、その中でアプリが動き、相手の画面（緑）が出ているかも見る
	if os.Getenv("SELFTEST_FRAMES") == "fixture" {
		n, err := mygo.EvalAs[float64](w.Page(), "return document.querySelectorAll('iframe').length")
		if err != nil || n < 2 || n > 24 {
			fmt.Println("通しでだめ: 枠の数が違う", n, err)
			os.Exit(1)
		}
		// 枠の中のアプリが動いているか。相手のVite+は、最初の1回だけ部品をまとめ直すので、20秒まで待つ
		alive := 0.0
		for range 10 {
			if alive = frameAlive(w, "fixture-alive", 2*time.Second); alive >= n {
				break
			}
		}
		if alive < n {
			fmt.Println("通しでだめ: 枠", n, "枚のうち、中のアプリが動いたのは", alive, "枚")
			fmt.Println(frameClues(w))
			os.Exit(1)
		}
		// 窓の絵にも、枠の中が写っているか。
		// Macでは、サイト分離を入れると、窓の絵（CapturePage）に枠の中が写らなかった（2026-12-27、GitHubが貸すMac。docs/unverified.md の M-8）。
		// 写らない理由と撮り方が決まるまで、Macでは結果を出すだけにする。ほかでは、写らなければ落とす。
		again, err := w.CapturePage()
		if err != nil {
			fmt.Println("絵を撮れない:", err)
			os.Exit(1)
		}
		if why := framesShow(again, wide); why != "" {
			if runtime.GOOS != "darwin" {
				fmt.Println("通しでだめ:", why)
				os.Exit(1)
			}
			fmt.Println("枠の絵（Mac、まだ写らない）:", why)
		}
		if file := os.Getenv("SELFTEST_EDIT"); file != "" {
			if why := stateKept(w, filepath.Join(filepath.Dir(file), "Part.tsx"), n); why != "" {
				fmt.Println("通しでだめ:", why)
				os.Exit(1)
			}
			if why := editShows(w, file, n); why != "" {
				fmt.Println("通しでだめ:", why)
				os.Exit(1)
			}
		}
		if why := framesStayIn(w, n); why != "" {
			fmt.Println("通しでだめ:", why)
			os.Exit(1)
		}
		if why := framesReused(w, n); why != "" {
			fmt.Println("通しでだめ:", why)
			os.Exit(1)
		}
		fmt.Println("枠:", n, "枚")
	}
	// 人に見せる絵を、少し拡大して撮り直す（SHOT_WHEEL は、つまむ動きの量。-120 で約1.8倍）。確かめには使わない
	if to, by := os.Getenv("SHOT"), os.Getenv("SHOT_WHEEL"); to != "" && by != "" {
		zoom := fmt.Sprintf(`const el=document.querySelector("canvas").parentElement;el.dispatchEvent(new WheelEvent("wheel",{ctrlKey:true,deltaY:%s,clientX:40,clientY:40,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,2500));return "ok"`, by)
		if _, err := mygo.EvalAs[string](w.Page(), zoom); err != nil {
			fmt.Println("拡大できない:", err)
			os.Exit(1)
		}
		big, err := w.CapturePage()
		if err == nil {
			err = os.WriteFile(to, big, 0o600)
		}
		if err != nil {
			fmt.Println("絵を残せない:", err)
			os.Exit(1)
		}
	}
	if file := os.Getenv("SELFTEST_EDIT"); file != "" {
		if why := pointAskUndo(w, filepath.Join(filepath.Dir(file), "Part.tsx")); why != "" {
			fmt.Println("通しでだめ:", why)
			os.Exit(1)
		}
	}
	if why := stopWhenFrozen(w, stop); why != "" {
		fmt.Println("通しでだめ:", why)
		os.Exit(1)
	}
	if why := coreComesBack(w, stop); why != "" {
		fmt.Println("通しでだめ:", why)
		os.Exit(1)
	}
	if why := checkUnseen(check); why != "" {
		fmt.Println("通しでだめ:", why)
		os.Exit(1)
	}
	fmt.Println("通しOK")
	mygo.App.Quit()
}

// waitLoaded は、Onecoatの画面（空のページではない物）の読み込みが終わるのを待つ。20秒で諦める。
func waitLoaded(w *mygo.Window, loaded <-chan struct{}) bool {
	limit := time.After(20 * time.Second)
	for {
		select {
		case <-loaded:
			if u := w.Page().URL(); u != "" && !strings.HasPrefix(u, "about:") {
				return true
			}
		case <-limit:
			return false
		}
	}
}

// canvasShows は、撮った絵の中で、最初の画面の四角（明るい）と、そのすぐ左上の背景（暗い）が見分けられるかを見る。
// 見分けられれば ""、だめなら理由。wide は窓の中の幅（Macの細かい画面では、絵の画素が2倍になる）。
func canvasShows(shot []byte, wide float64) string {
	img, err := png.Decode(bytes.NewReader(shot))
	if err != nil || wide <= 0 {
		return fmt.Sprint("絵を読めない: ", err)
	}
	k := float64(img.Bounds().Dx()) / wide
	light := func(x, y float64) uint32 {
		r, _, _, _ := img.At(img.Bounds().Min.X+int(x*k), img.Bounds().Min.Y+int(y*k)).RGBA()
		return r >> 8
	}
	// 最初の四角は (40,40) から 240×160。真ん中は (160,120)、背景は (20,20)。枠が上に載っていても、枠の中は明るい
	if box, back := light(160, 120), light(20, 20); box < 150 && !isGreen(img, 160*k, 120*k) || back > 80 || back < 20 {
		return fmt.Sprintf("キャンバスに画面の四角が出ていない（四角の明るさ %d、背景の明るさ %d）", box, back)
	}
	return ""
}

func isGreen(img image.Image, x, y float64) bool {
	r, g, b, _ := img.At(img.Bounds().Min.X+int(x), img.Bounds().Min.Y+int(y)).RGBA()
	return g>>8 > 150 && r>>8 < 90 && b>>8 < 120
}

// anyFrames は、どのアプリを映していても使える見方。枠の数と、そのうち、中のアプリが動いて、コードの指紋を1つでも名乗った枠の数を返す。
// 指紋は、起こす役がどのアプリにも差す物（mirror/evidence.mjs）なので、確かめ用アプリでなくても答える。
// 相手のVite+は、最初の1回だけ部品をまとめ直すので、全部の枠が答えるまで、聞き直しながら30秒まで待つ。
func anyFrames(w *mygo.Window) (n, answered float64) {
	for start := time.Now(); time.Since(start) < 30*time.Second; {
		got, err := mygo.EvalAs[[]float64](w.Page(), `
const from=new Set();const on=(e)=>{if(e.data&&e.data.t==="ev"&&e.data.ev&&Object.keys(e.data.ev).length>0)from.add(e.source)};addEventListener("message",on);
const frames=document.querySelectorAll("iframe");for(const f of frames)f.contentWindow?.postMessage("ask","*");
await new Promise(r=>setTimeout(r,1000));removeEventListener("message",on);return [frames.length,from.size]`)
		if err != nil || len(got) != 2 {
			fmt.Println("枠に聞けない:", err)
			continue
		}
		if n, answered = got[0], got[1]; n > 0 && answered >= n {
			break
		}
	}
	return n, answered
}

// aiSays は、どのアプリを映していても使える段。1枚目の枠のどこかを押して指し、頼み、返事に want の文が出るのを待つ。
// 直ったかどうかは見ない（返事だけを見る）。頼みの文は、にせのAIには直せない形にしてある。
func aiSays(w *mygo.Window, want string) string {
	const ask = "ここの見た目を整えて"
	// 相手のリポジトリのファイルは、どれも src/ から始まる道で指される
	pointed, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointScan, "src/"))
	if err != nil || !strings.Contains(pointed, "src/") {
		return fmt.Sprint("AI: 指せない ", pointed, err)
	}
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointAsk, ask)); err != nil || v != "ok" {
		return fmt.Sprint("AI: 頼めない ", v, err)
	}
	// 返事にその文が出るまで、60秒まで待つ（AIを起こすのに時間がかかる。途中のカードには、まだ返事が無い）
	said, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(`const find=()=>[...document.querySelectorAll("article")].find(a=>a.innerText.includes(%q))?.innerText||"頼みが見えない";
for(let i=0;i<1200&&!find().includes(%q);i++)await new Promise(r=>setTimeout(r,50));return find();`, ask, want))
	if err != nil || !strings.Contains(said, want) {
		return fmt.Sprint("AI: 60秒待っても、返事に「", want, "」が出ない: ", said, " ", err)
	}
	fmt.Printf("AI: 指して（%s）頼むと、返事に「%s」が出た\n", pointed, want)
	return ""
}

// frameClues は、枠が出ないときの手がかり（1枚目の住所と、そこへ外枠から取りに行った結果）。
func frameClues(w *mygo.Window) string {
	src, err := mygo.EvalAs[string](w.Page(), "return document.querySelector('iframe')?.src ?? ''")
	if err != nil || src == "" {
		return fmt.Sprint("手がかり: 枠の住所が読めない ", err)
	}
	u, err := url.Parse(src)
	if err != nil {
		return fmt.Sprint("手がかり: 住所の形が違う ", err)
	}
	said := "手がかり: 住所の形 " + strings.Replace(u.Host, strings.SplitN(u.Hostname(), "-", 2)[len(strings.SplitN(u.Hostname(), "-", 2))-1], "秘密.localhost", 1)
	ips, err := net.LookupHost(u.Hostname())
	said += fmt.Sprint(" / 名前を引いた結果 ", ips, " ", err)
	for _, ip := range []string{"127.0.0.1", "[::1]"} {
		req, err := http.NewRequest(http.MethodGet, "http://"+ip+":"+u.Port()+"/", nil)
		if err != nil {
			continue
		}
		req.Host = u.Host
		res, err := (&http.Client{Timeout: 5 * time.Second}).Do(req)
		if err != nil {
			said += fmt.Sprint(" / ", ip, " つながらない ", err)
			continue
		}
		_ = res.Body.Close()
		said += fmt.Sprint(" / ", ip, " ", res.StatusCode)
	}
	return said
}

// frameAlive は、枠の中のアプリが動いているか（word の知らせを送ってくるか）を wait の間聞き、送ってきた枠の数を返す。
func frameAlive(w *mygo.Window, word string, wait time.Duration) float64 {
	heard, err := mygo.EvalAs[float64](w.Page(), fmt.Sprintf(`
const from=new Set();const on=(e)=>{if(e.data===%q)from.add(e.source)};addEventListener("message",on);
await new Promise(r=>setTimeout(r,%d));removeEventListener("message",on);return from.size`, word, wait.Milliseconds()))
	if err != nil {
		fmt.Println("枠の知らせを聞けない:", err)
		return 0
	}
	return heard
}

// framesReused は、キャンバスを遠くへ動かして戻しても、映していた枠が作り直されず、読み直しもしないことを見る（枠の使い回し。2番）。
func framesReused(w *mygo.Window, n float64) string {
	said, err := mygo.EvalAs[string](w.Page(), `
const el=document.querySelector("canvas").parentElement;const had=[...document.querySelectorAll("iframe")];const src=had.map(f=>f.src);let loads=0;
for(const f of had)f.addEventListener("load",()=>{loads++});
const pan=async(dx)=>{for(let i=0;i<10;i++){el.dispatchEvent(new WheelEvent("wheel",{deltaX:dx/10,deltaY:0,clientX:40,clientY:40,bubbles:true,cancelable:true}));await new Promise(r=>requestAnimationFrame(r))}await new Promise(r=>setTimeout(r,700))};
await pan(900);const away=document.querySelectorAll("iframe").length;await pan(-900);
const now=[...document.querySelectorAll("iframe")];
return JSON.stringify({had:had.length,away,now:now.length,same:had.filter((f,i)=>now.includes(f)&&f.src===src[i]).length,loads})`)
	if err != nil {
		return "動かして戻す確かめができない: " + err.Error()
	}
	var got struct{ Had, Away, Now, Same, Loads float64 }
	if err := json.Unmarshal([]byte(said), &got); err != nil {
		return "動かして戻したあとの様子を読めない: " + said
	}
	if got.Had != n || got.Same != got.Had || got.Loads != 0 || got.Now > 24 {
		return "動かして戻したら、枠が作り直された、または読み直された: " + said
	}
	fmt.Printf("使い回し: 動かして戻しても、%v枚の枠はそのまま（読み直し0回。動かした先では%v枚、戻したあとは%v枚）\n", got.Had, got.Away, got.Now)
	return ""
}

// framesStayIn は、枠の中のアプリがわざと外へ出ようとしても（窓ごと別のページへ行く、新しい窓を開く、外向きのリンクを押す）、
// キャンバスがそのまま残ることを見る（15番）。確かめ用アプリは "fixture-escape" と言われると、3通りで出ようとする。
func framesStayIn(w *mygo.Window, n float64) string {
	said, err := mygo.EvalAs[string](w.Page(), `
window.__stay="here";const tried=[];const on=(e)=>{if(typeof e.data==="string"&&e.data.startsWith("fixture-escape-tried"))tried.push(e.data)};addEventListener("message",on);
for(const f of document.querySelectorAll("iframe"))f.contentWindow?.postMessage("fixture-escape","*");
await new Promise(r=>setTimeout(r,1500));removeEventListener("message",on);
return JSON.stringify({tried:tried.length,first:tried[0]||"",frames:document.querySelectorAll("iframe").length,area:!!document.querySelector("textarea"),stay:window.__stay,at:location.pathname})`)
	if err != nil {
		return "枠が外へ出ようとしたあと、窓の画面が返事をしない: " + err.Error()
	}
	var got struct {
		Tried  float64 `json:"tried"`
		First  string  `json:"first"`
		Frames float64 `json:"frames"`
		Area   bool    `json:"area"`
		Stay   string  `json:"stay"`
		At     string  `json:"at"`
	}
	if err := json.Unmarshal([]byte(said), &got); err != nil {
		return "枠が外へ出ようとしたあとの様子を読めない: " + said
	}
	if got.Tried < n {
		return fmt.Sprintf("外へ出ようとした枠は %v枚のうち %v枚（確かめが成り立っていない）", n, got.Tried)
	}
	if got.Frames != n || !got.Area || got.Stay != "here" {
		return "枠が外へ出ようとしたら、キャンバスが替わった: " + said
	}
	if alive := frameAlive(w, "fixture-edited", time.Second) + frameAlive(w, "fixture-alive", time.Second); alive < n {
		return fmt.Sprintf("枠が外へ出ようとしたあと、動いている枠は %v枚のうち %v枚", n, alive)
	}
	fmt.Printf("守り: %v枚の枠が外へ出ようとしても、キャンバスは残った（%s）\n", n, got.First)
	return ""
}

// frameShown は、「このファイルは、この指紋のコードで動いている」と名乗った枠の数を返す（映った、の証拠。15番）。
// 枠に聞き（"ask"）、wait の間、返事を集める。
func frameShown(w *mygo.Window, name, print string, wait time.Duration) float64 {
	said, err := mygo.EvalAs[float64](w.Page(), fmt.Sprintf(`
const from=new Set();const on=(e)=>{if(e.data&&e.data.t==="ev"&&e.data.ev&&e.data.ev[%q]===%q)from.add(e.source)};addEventListener("message",on);
for(const f of document.querySelectorAll("iframe"))f.contentWindow?.postMessage("ask","*");
await new Promise(r=>setTimeout(r,%d));removeEventListener("message",on);return from.size`, name, print, wait.Milliseconds()))
	if err != nil {
		fmt.Println("枠の指紋を聞けない:", err)
		return 0
	}
	return said
}

// allShown は、n 枚の枠が全部その指紋を名乗るまで、聞き直しながら待つ（10秒まで）。名乗った枚数を返す。
// 1回だけ聞いて1秒待つ形では、GitHubが貸すMacで、6枚のうち1枚しか間に合わないことがあった（2026-12-28）。
func allShown(w *mygo.Window, name, print string, n float64) float64 {
	shown := 0.0
	for start := time.Now(); shown < n && time.Since(start) < 10*time.Second; {
		shown = frameShown(w, name, print, time.Second)
	}
	return shown
}

// filePrint は、中身の指紋。mirror/evidence.mjs と同じ作り方（短くした sha1）。
func filePrint(code []byte) string {
	sum := sha1.Sum(code) //nolint:gosec // 守りのためではなく、同じ中身かを見分けるための指紋
	return hex.EncodeToString(sum[:])[:16]
}

// editShows は、映しているアプリのファイルを1か所直して保存し、全部の枠が新しいコードで動くまでの時間を見る。
// 直したらすぐ変わる（段階2）。確かめ用アプリは、知らせの言葉を変えると、新しい言葉を送ってくる。
func editShows(w *mygo.Window, file string, n float64) string {
	code, err := os.ReadFile(file)
	if err != nil {
		return "直すファイルを読めない: " + err.Error()
	}
	if !bytes.Contains(code, []byte("fixture-alive")) {
		return "直す所が見つからない"
	}
	edited := bytes.Replace(code, []byte("fixture-alive"), []byte("fixture-edited"), 1)
	name := "src/" + filepath.Base(file)
	if old := allShown(w, name, filePrint(code), n); old < n {
		return fmt.Sprintf("直す前のコードの指紋を名乗った枠は %v枚のうち %v枚", n, old)
	}
	start := time.Now()
	if err := os.WriteFile(file, edited, 0o600); err != nil {
		return "直したファイルを書けない: " + err.Error()
	}
	got := 0.0
	for time.Since(start) < 20*time.Second {
		if got = frameAlive(w, "fixture-edited", 300*time.Millisecond); got >= n {
			fmt.Printf("直して保存してから、%v枚の枠が全部変わるまで: %dミリ秒以内\n", n, time.Since(start).Milliseconds())
			// 本当に変わった枠が、新しいコードの指紋を名乗るか。古い指紋を名乗る枠が残っていないか
			if shown := allShown(w, name, filePrint(edited), n); shown < n {
				return fmt.Sprintf("新しいコードの指紋を名乗った枠は %v枚のうち %v枚", n, shown)
			}
			if stale := frameShown(w, name, filePrint(code), time.Second); stale > 0 {
				return fmt.Sprintf("変わったのに、古いコードの指紋を名乗る枠が %v枚", stale)
			}
			fmt.Printf("指紋: %v枚とも、新しいコードの指紋を名乗った\n", n)
			return ""
		}
	}
	return fmt.Sprintf("直して保存しても、変わった枠は %v枚のうち %v枚。%s", n, got, editClues(w))
}

// editClues は、直しても枠が変わらないときの手がかり（古いコードのまま動いている枠の数と、起こす役が新しいコードを出しているか）。
func editClues(w *mygo.Window) string {
	said := fmt.Sprint("手がかり: 古いままの枠 ", frameAlive(w, "fixture-alive", time.Second), "枚")
	src, err := mygo.EvalAs[string](w.Page(), "return document.querySelector('iframe')?.src ?? ''")
	u, bad := url.Parse(src)
	if err != nil || bad != nil || src == "" {
		return said + " / 枠の住所が読めない"
	}
	req, err := http.NewRequest(http.MethodGet, "http://127.0.0.1:"+u.Port()+"/src/main.tsx", nil)
	if err != nil {
		return said
	}
	req.Host = u.Host
	res, err := (&http.Client{Timeout: 5 * time.Second}).Do(req)
	if err != nil {
		return said + fmt.Sprint(" / 起こす役につながらない ", err)
	}
	body, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err := res.Body.Close(); err != nil {
		said += " / 読み終わりでつまずいた"
	}
	return said + fmt.Sprint(" / 起こす役が出すコードは新しいか ", bytes.Contains(body, []byte("fixture-edited")))
}

// framesShow は、1枚目と2枚目の枠の真ん中に、確かめ用アプリの色（緑）が出ているかを見る。
// 2枚目は (320,40) から。枠ごとに住所の名前が違うので、2枚とも出れば、名前の違う住所で映せている。
func framesShow(shot []byte, wide float64) string {
	img, err := png.Decode(bytes.NewReader(shot))
	if err != nil || wide <= 0 {
		return fmt.Sprint("絵を読めない: ", err)
	}
	k := float64(img.Bounds().Dx()) / wide
	for i, at := range [][2]float64{{160, 120}, {440, 120}} {
		if !isGreen(img, at[0]*k, at[1]*k) {
			r, g, b, _ := img.At(img.Bounds().Min.X+int(at[0]*k), img.Bounds().Min.Y+int(at[1]*k)).RGBA()
			return fmt.Sprintf("%d枚目の枠に、映したアプリの画面が出ていない（色 %d,%d,%d）", i+1, r>>8, g>>8, b>>8)
		}
	}
	return ""
}

const askSlow = `
const area=document.querySelector("textarea"); if(!area) return "欄がない";
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(area,"ゆっくり直して");area.dispatchEvent(new InputEvent("input",{bubbles:true}));
await new Promise(r=>setTimeout(r,30)); document.querySelector("form button").click();
for(let i=0;i<200;i++){if([...document.querySelectorAll("article")].some(a=>a.innerText.includes("ゆっくり")))return "ok";await new Promise(r=>setTimeout(r,25))}
return "頼みが出ない";`

// freeze は、答えを返したすぐあとに、キャンバスの窓を固まらせる（%d ミリ秒、何もできなくする）。
const freeze = `setTimeout(()=>{const t=Date.now();while(Date.now()-t<%d){}},50);return "ok";`

const stopPress = `
const until=async(f)=>{for(let i=0;i<200;i++){const v=f();if(v)return v;await new Promise(r=>setTimeout(r,25))}return null};
const note=()=>document.querySelector('[role="status"]')?.textContent??"";
if(!await until(()=>/1/.test(note()))) return "動いている仕事が見えない: "+note();
const t=Date.now(); document.querySelector("button").click();
if(!await until(()=>!/[0-9]/.test(note()))) return "止まらない: "+note();
return "ok "+(Date.now()-t);`

const stopped = `
const mine=()=>[...document.querySelectorAll("article")].find(a=>a.innerText.includes("ゆっくり"))?.innerText??"";
for(let i=0;i<200;i++){if(mine().includes("戻しました"))break;await new Promise(r=>setTimeout(r,25))}
return mine().includes("戻しました")&&!mine().includes("を直しました")?"ok":"止めたのに、戻したことになっていない: "+mine();`

// stopWhenFrozen は、キャンバスの窓が固まっている間に、止めるボタンの窓で止められるかを見る。
// にせのAIに30秒かかる頼みをし、キャンバスの窓を6秒固まらせ、その間に止めるボタンを押す。6秒より早く止まれば、固まっていても押せた。
func stopWhenFrozen(w, stop *mygo.Window) string {
	const frozen = 6 * time.Second
	if v, err := mygo.EvalAs[string](w.Page(), askSlow); err != nil || v != "ok" {
		return fmt.Sprint("止める: 頼めない ", v, err)
	}
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(freeze, frozen.Milliseconds())); err != nil || v != "ok" {
		return fmt.Sprint("止める: 固まらせられない ", v, err)
	}
	time.Sleep(300 * time.Millisecond)
	// SHOT_STOP があれば、止めるボタンの窓の絵を残す（人に見せる絵。確かめには使わない）
	if to := os.Getenv("SHOT_STOP"); to != "" {
		if shot, err := stop.CapturePage(); err == nil {
			_ = os.WriteFile(to, shot, 0o600)
		}
	}
	from := time.Now()
	pressed, err := mygo.EvalAs[string](stop.Page(), stopPress)
	took := time.Since(from)
	if err != nil || !strings.HasPrefix(pressed, "ok") {
		return fmt.Sprint("止める: ", pressed, err)
	}
	if took > frozen-time.Second {
		return fmt.Sprint("止める: キャンバスが固まっている間に止まらなかった（", took.Round(time.Millisecond), "）")
	}
	// 固まりが解けたあと、キャンバスの窓でも「戻しました」になっている（遅れて「直しました」にならない）
	if v, err := mygo.EvalAs[string](w.Page(), stopped); err != nil || v != "ok" {
		return fmt.Sprint("止める: ", v, err)
	}
	fmt.Println("止める: キャンバスを", frozen, "固まらせている間に、押してから", strings.TrimPrefix(pressed, "ok "), "ミリ秒で止まった")
	return ""
}

// askFor は、text を頼み、その頼みが画面に出るまで待つ（5秒まで）。
const askFor = `
const area=document.querySelector("textarea"); if(!area) return "欄がない";
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(area,%q);area.dispatchEvent(new InputEvent("input",{bubbles:true}));
await new Promise(r=>setTimeout(r,30)); document.querySelector("form button").click();
for(let i=0;i<200;i++){if([...document.querySelectorAll("article")].some(a=>a.innerText.includes(%q)))return "ok";await new Promise(r=>setTimeout(r,25))}
return "頼みが出ない";`

// undoneSoon は、word の入った頼みが「戻しました」になるまで待つ（20秒まで）。
const undoneSoon = `
const mine=()=>[...document.querySelectorAll("article")].find(a=>a.innerText.includes(%q))?.innerText??"";
for(let i=0;i<800;i++){if(mine().includes("戻しました"))return "ok";await new Promise(r=>setTimeout(r,25))}
return "戻したことになっていない: "+mine();`

// coreComesBack は、本体が固まっているときに「止める」を押すと、外枠が落として起こし直すかを見る（15番）。
// にせのAIに30秒かかる頼みをし、本体を止める（SIGSTOP。生きているが、何も答えない）。止めるボタンの窓で止めるを押す。
// 本体は0.3秒答えないので、外枠が落として起こし直す。起きた本体が、途中の頼みを「戻しました」にし、そのあとの新しい頼みを受け取れば、合格。
func coreComesBack(w, stop *mygo.Window) string {
	const slow, again = "ゆっくり色を変えて", "起こし直したあとの頼み"
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(askFor, slow, "色を変えて")); err != nil || v != "ok" {
		return fmt.Sprint("起こし直す: 頼めない ", v, err)
	}
	// ここまでに落とした回数（重いMacでは、前の確かめの「止める」で、もう落としていることがある。それは決まりどおり）
	before := coreKills()
	old := corePid.Load()
	if err := syscall.Kill(int(old), syscall.SIGSTOP); err != nil {
		return fmt.Sprint("起こし直す: 本体を固められない ", err)
	}
	from := time.Now()
	if pressed, err := mygo.EvalAs[string](stop.Page(), stopPress); err != nil || !strings.HasPrefix(pressed, "ok") {
		return fmt.Sprint("起こし直す: 止めるを押せない ", pressed, err)
	}
	took := time.Since(from)
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(undoneSoon, "色を変えて")); err != nil || v != "ok" {
		return fmt.Sprint("起こし直す: ", v, err)
	}
	if corePid.Load() == old {
		return "起こし直す: 本体が替わっていない"
	}
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(askFor, again, again)); err != nil || v != "ok" {
		return fmt.Sprint("起こし直す: 起こし直したあとに頼めない ", v, err)
	}
	if n := coreKills(); n != before+1 {
		return fmt.Sprint("起こし直す: 落とすのは1回のはずが、", n-before, "回")
	}
	fmt.Println("起こし直す: 本体が固まっている間に止めるを押すと、", took.Round(10*time.Millisecond), "で止まり、途中の頼みは「戻しました」になり、次の頼みも受け取った（それまでに落とした回数", before, "）")
	return ""
}

// screenShot は、画面全体の絵を撮る（Macの screencapture。人の目に見えている物）。
func screenShot() (image.Image, error) {
	file := filepath.Join(os.TempDir(), fmt.Sprintf("onecoat-screen-%d.png", os.Getpid()))
	if out, err := exec.Command("screencapture", "-x", file).CombinedOutput(); err != nil {
		return nil, fmt.Errorf("%w: %s", err, out)
	}
	f, err := os.Open(file)
	if err != nil {
		return nil, err
	}
	defer func() {
		_ = f.Close()
		_ = os.Remove(file)
	}()
	return png.Decode(f)
}

// differ は、2枚の絵で、色がはっきり違う点の割合（0から1。8点おきに見る）。大きさが違えば1。
func differ(a, b image.Image) float64 {
	if a.Bounds() != b.Bounds() {
		return 1
	}
	far := func(p, q uint32) bool { return max(p, q)-min(p, q) > 0x1000 }
	seen, off := 0, 0
	for y := a.Bounds().Min.Y; y < a.Bounds().Max.Y; y += 8 {
		for x := a.Bounds().Min.X; x < a.Bounds().Max.X; x += 8 {
			r1, g1, b1, _ := a.At(x, y).RGBA()
			r2, g2, b2, _ := b.At(x, y).RGBA()
			seen++
			if far(r1, r2) || far(g1, g2) || far(b1, b2) {
				off++
			}
		}
	}
	return float64(off) / float64(max(seen, 1))
}

// checkUnseen は、確かめ用の窓が、人の目に入っていないかを見る（Macだけ。ほかでは、見えない窓なので見ない）。
// 画面全体の絵を、窓を出したままと、隠したあとの2回撮る。確かめ用の窓が見えていれば、2枚は大きく違う
// （2026-12-28: 画面の外に置いたつもりの窓が、白い窓としてキャンバスにかぶさっていた。窓の中の絵では分からなかった）。
func checkUnseen(check *mygo.Window) string {
	if runtime.GOOS != "darwin" {
		return ""
	}
	// 画面を撮る許可が無い動かし方（包んだアプリを Finder と同じ道で起こす確かめ）では、飛ばす。そこでは、外から撮った絵と窓の一覧で見る。
	// いつもの確かめ（mac-check）では、この値を付けない
	if os.Getenv("SELFTEST_NO_SCREEN") != "" {
		fmt.Println("隠れ: 飛ばした（SELFTEST_NO_SCREEN。画面全体の絵を、ここでは撮れない）")
		return ""
	}
	with, err := screenShot()
	if err != nil {
		return fmt.Sprint("隠れ: 画面全体の絵を撮れない ", err)
	}
	check.Hide()
	time.Sleep(time.Second)
	without, err := screenShot()
	check.ShowInactive()
	if err != nil {
		return fmt.Sprint("隠れ: 画面全体の絵を撮れない ", err)
	}
	off := differ(with, without)
	if off > 0.02 {
		return fmt.Sprintf("隠れ: 確かめ用の窓が、画面に見えている（隠すと、画面の%.1f%%が変わった）", off*100)
	}
	fmt.Printf("隠れ: 確かめ用の窓は、画面に見えていない（隠しても、変わったのは画面の%.2f%%）\n", off*100)
	return ""
}

// frameStates は、枠に word を言い、返ってきた状態の知らせを集める（同じ知らせは1つにまとめ、枚数を数える）。
// 全部の枠が答えるまで、5秒まで待つ（GitHubが貸すMacで、0.4秒では1枚も答えないことがあった）。
func frameStates(w *mygo.Window, word string) (map[string]float64, error) {
	said, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(`
const got={};let heard=0;const on=(e)=>{if(typeof e.data==="string"&&e.data.startsWith("fixture-state ")){got[e.data.slice(14)]=(got[e.data.slice(14)]||0)+1;heard++}};addEventListener("message",on);
const frames=document.querySelectorAll("iframe");for(const f of frames)f.contentWindow?.postMessage(%q,"*");
for(let i=0;i<100&&heard<frames.length;i++)await new Promise(r=>setTimeout(r,50));removeEventListener("message",on);return JSON.stringify(got)`, word))
	if err != nil {
		return nil, err
	}
	got := map[string]float64{}
	return got, json.Unmarshal([]byte(said), &got)
}

// stateKept は、部品を1つ直して保存したあとに、画面の状態がどこまで残るかを測る（C-5。設計メモで最後まで決まっていない点）。
// 直す部品の中の数と入力、開いた欄、直さない隣の部品の数を先に作り、直したあとに読む。
// 落とすのは、状態を作れない、直しても枠が変わらない、開いていた欄とメニューが開き直らない（Q21の答え）、のどれか。数と入力途中の文字の残り方は、測って出すだけ。
func stateKept(w *mygo.Window, file string, n float64) string {
	const made = "part:part-v1 inner:2 side:4 typed:abc open:true menu:true"
	// 全部の枠が状態を作るまで、何度か言う（枠の中のアプリは、2回目からは作り直さずに、今の状態を答える）。
	// GitHubが貸すMacで、1回だけ言う形では、8枚のうち1枚しか答えないことがあった
	var before map[string]float64
	var err error
	for start := time.Now(); before[made] < n; {
		before, err = frameStates(w, "fixture-state-set")
		if err != nil || time.Since(start) > 30*time.Second {
			return fmt.Sprint("状態: 直す前の状態を作れない ", before, err)
		}
	}
	code, err := os.ReadFile(file)
	if err != nil || !bytes.Contains(code, []byte("part-v1")) {
		return fmt.Sprint("状態: 直す部品を読めない ", err)
	}
	if err := os.WriteFile(file, bytes.Replace(code, []byte("part-v1"), []byte("part-v2"), 1), 0o600); err != nil {
		return "状態: 直した部品を書けない: " + err.Error()
	}
	var after map[string]float64
	for start := time.Now(); time.Since(start) < 20*time.Second; {
		after, err = frameStates(w, "fixture-state-ask")
		if err != nil {
			return "状態: 直したあとの状態を聞けない: " + err.Error()
		}
		changed, reopened := 0.0, 0.0
		for said, frames := range after {
			if strings.HasPrefix(said, "part:part-v2 ") {
				changed += frames
			}
			// 開いていた欄とメニューは、ツールが開き直す（Q21の答え）。数と入力途中の文字は、戻らなくてよい
			if strings.HasPrefix(said, "part:part-v2 ") && strings.HasSuffix(said, " open:true menu:true") {
				reopened += frames
			}
		}
		if changed >= n && reopened >= n {
			kinds := make([]string, 0, len(after))
			for said := range after {
				kinds = append(kinds, strings.TrimPrefix(said, "part:part-v2 "))
			}
			fmt.Printf("状態: 部品を直す前は inner:2 side:4 typed:abc open:true menu:true。直したあとは、%v枚とも %s（開いていた欄とメニューは、開き直した）\n", n, strings.Join(kinds, " / "))
			return ""
		}
		if changed >= n && time.Since(start) > 8*time.Second {
			return fmt.Sprint("状態: 部品を直したあと、開いていた欄とメニューが開き直らない ", after)
		}
	}
	return fmt.Sprint("状態: 部品を直して保存しても、枠が変わらない ", after)
}

// pointScan は、キャンバスを拡大し、1枚目の枠の上を少しずつ場所を変えて押す。横の画面に「指している所」として want のファイルが出たら、その文を返す。
const pointScan = pointHead + pointZoom + pointBody

// pointScanAgain は、拡大をもう足さずに、同じ所を指し直す（拡大を重ねるほど、押して探す所が増えて遅くなる）
const pointScanAgain = pointHead + pointBody

const pointHead = `
const board=document.querySelector("canvas");const el=board.parentElement;`

const pointZoom = `
el.dispatchEvent(new WheelEvent("wheel",{ctrlKey:true,deltaY:-120,clientX:40,clientY:40,bubbles:true,cancelable:true}));
await new Promise(r=>setTimeout(r,1500));`

const pointBody = `
const b=board.getBoundingClientRect();
const f=[...document.querySelectorAll("iframe")].map(f=>f.getBoundingClientRect()).filter(r=>r.left>=b.left&&r.top>=b.top&&r.left<b.right-60&&r.top<b.bottom-60).sort((p,q)=>p.left+p.top-q.left-q.top);
const r=f[0];if(!r)return "窓の中に枠がない";
const heard=[];const on=(e)=>{if(e.data&&e.data.t==="pointed")heard.push(String(e.data.at))};addEventListener("message",on);
const said=()=>[...document.querySelectorAll('[role="status"]')].map(p=>p.textContent).find(t=>t.includes(%q))??"";
for(let y=r.top+6;y<Math.min(r.bottom,b.bottom);y+=10)for(let x=r.left+6;x<Math.min(r.right,b.right);x+=14){
board.dispatchEvent(new MouseEvent("click",{clientX:x,clientY:y,bubbles:true}));
for(let i=0;i<12;i++){if(said())return said();await new Promise(r=>setTimeout(r,25))}}
removeEventListener("message",on);
return "押しても、指せなかった（枠 "+Math.round(r.left)+","+Math.round(r.top)+" "+Math.round(r.width)+"x"+Math.round(r.height)+"、枠の答え "+heard.length+"個: "+[...new Set(heard)].slice(0,6).join(" ")+"）";`

// pointAsk は、指したまま、頼みを書いて送る。
const pointAsk = `
const area=document.querySelector("textarea"); if(!area) return "欄がない";
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(area,%q);area.dispatchEvent(new InputEvent("input",{bubbles:true}));
await new Promise(r=>setTimeout(r,50)); document.querySelector("form button").click(); return "ok";`

// pointUndo は、その頼みの「戻す」を押す。
const pointUndo = `
const find=()=>{const card=[...document.querySelectorAll("article")].find(a=>a.innerText.includes(%q));return {card,b:card&&[...card.querySelectorAll("button")].at(-1)}};
// 確かめが終わって「直しました」になるまで、ボタンは出ない。30秒まで待つ
for(let i=0;i<600&&!find().b;i++)await new Promise(r=>setTimeout(r,50));
const {card,b}=find(); if(!b) return "戻すボタンがない: "+(card?card.innerText:"頼みが見えない"); b.click(); return "ok";`

// pointAskUndo は、段階3の通し。映した画面の1か所を押して指し、頼み、ファイルが変わって枠に映るのを見て、戻すとファイルが元に戻るのを見る（AIは、にせ）。
func pointAskUndo(w *mygo.Window, file string) string {
	const ask = "「more」を「もっと」に"
	before, err := os.ReadFile(file)
	if err != nil || !bytes.Contains(before, []byte(">more<")) {
		return fmt.Sprint("指す: 直す部品を読めない ", err)
	}
	name := "src/" + filepath.Base(file)
	pointed, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointScan, name))
	if err != nil || !strings.Contains(pointed, name) {
		return fmt.Sprint("指す: ", pointed, err)
	}
	// SHOT_POINT があれば、指した所の絵を残す（人に見せる絵。確かめには使わない）
	if to := os.Getenv("SHOT_POINT"); to != "" {
		if shot, err := w.CapturePage(); err == nil {
			_ = os.WriteFile(to, shot, 0o600)
		}
	}
	start := time.Now()
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointAsk, ask)); err != nil || v != "ok" {
		return fmt.Sprint("指す: 頼めない ", v, err)
	}
	fileHas := func(word string, want bool) ([]byte, bool) {
		for t := time.Now(); time.Since(t) < 10*time.Second; time.Sleep(20 * time.Millisecond) {
			if code, err := os.ReadFile(file); err == nil && bytes.Contains(code, []byte(word)) == want {
				return code, true
			}
		}
		return nil, false
	}
	after, ok := fileHas(">もっと<", true)
	if !ok {
		return "指す: 頼んでも、ファイルが変わらない"
	}
	wrote := time.Since(start)
	shown := 0.0
	for t := time.Now(); time.Since(t) < 15*time.Second && shown < 1; {
		shown = frameShown(w, name, filePrint(after), 300*time.Millisecond)
	}
	if shown < 1 {
		return "指す: ファイルは変わったが、新しいコードの指紋を名乗る枠が無い"
	}
	if to := os.Getenv("SHOT_POINT_DONE"); to != "" {
		if shot, err := w.CapturePage(); err == nil {
			_ = os.WriteFile(to, shot, 0o600)
		}
	}
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointUndo, ask)); err != nil || v != "ok" {
		return fmt.Sprint("指す: 戻せない ", v, err)
	}
	back, ok := fileHas(">もっと<", false)
	if !ok || !bytes.Equal(back, before) {
		return "指す: 戻しても、ファイルが元に戻らない"
	}
	fmt.Printf("指す: 押して指し（%s）、頼んでから %v ミリ秒でファイルが変わり、%v枚の枠に映った。戻すと、ファイルは元どおり\n", strings.TrimSpace(pointed), wrote.Milliseconds(), shown)
	if bad := lookStops(w, name, before, file, "「display:none」を「display:block」に", "押せない", "ボタンが押せなくなる直し"); bad != "" {
		return bad
	}
	// 指した画面（/p0）では何も起きず、同じ部品を使うほかの画面（/p1）でだけボタンが押せなくなる直し
	return lookStops(w, name, before, file, "「pointer-events:none」を「pointer-events:auto」に", "ほかの画面（/p1）: 押せない", "ほかの画面だけでボタンが押せなくなる直し")
}

// lookStops は、見た目の確かめの通し。ボタンが押せなくなる直し（what）を頼み、「直していません」と理由（why）が出て、ファイルが元のままなのを見る（11番、Q17）。
func lookStops(w *mygo.Window, name string, before []byte, file, ask, why, what string) string {
	if pointed, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointScanAgain, name)); err != nil || !strings.Contains(pointed, name) {
		return fmt.Sprint("見た目: 指せない ", pointed, err)
	}
	start := time.Now()
	if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointAsk, ask)); err != nil || v != "ok" {
		return fmt.Sprint("見た目: 頼めない ", v, err)
	}
	said, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(lookSaid, ask))
	// Macでは、見えない窓の中の枠が止まってしまい、調べた結果が返らない（2026-12-27、GitHubが貸すMac。docs/unverified.md の S-10）。
	// そのとき、見た目の確かめは飛ばされ、直しはそのまま入る。ここでは落とさず、飛ばされたことを1行で言い、直しを戻して終わる
	if err == nil && runtime.GOOS == "darwin" && !strings.Contains(said, "直していません") {
		if v, err := mygo.EvalAs[string](w.Page(), fmt.Sprintf(pointUndo, ask)); err != nil || v != "ok" {
			return fmt.Sprint("見た目: 飛ばされた直しを戻せない ", v, err)
		}
		for t := time.Now(); time.Since(t) < 10*time.Second; time.Sleep(50 * time.Millisecond) {
			if now, err := os.ReadFile(file); err == nil && bytes.Equal(now, before) {
				fmt.Printf("見た目: このMacでは、確かめ用の窓が答えず、見た目の確かめは飛ばされた（%sが、そのまま入った。戻すと元どおり）\n", what)
				return ""
			}
		}
		return "見た目: 飛ばされた直しを戻しても、ファイルが元に戻らない"
	}
	if err != nil || !strings.Contains(said, "直していません") || !strings.Contains(said, why) {
		return fmt.Sprint("見た目: ", what, "なのに、止めなかった: ", said, err)
	}
	took := time.Since(start)
	if now, err := os.ReadFile(file); err != nil || !bytes.Equal(now, before) {
		return "見た目: 止めたのに、ファイルが元のままでない"
	}
	fmt.Printf("見た目: %sを頼むと、%v ミリ秒で「直していません」と理由（%s）が出て、ファイルは元のまま\n", what, took.Milliseconds(), why)
	return ""
}

// lookSaid は、頼みが終わる（「直していません」と出る、または「戻す」ボタンが出る）まで待って、その文を返す
const lookSaid = `const find=()=>[...document.querySelectorAll("article")].find(a=>a.innerText.includes(%q));
for(let i=0;i<800;i++){const c=find();const t=c?.innerText||"";if(t.includes("直していません")||c?.querySelector("button"))return t;await new Promise(r=>setTimeout(r,50))}
return "答えが出ない: "+(find()?.innerText||"頼みが見えない");`
