package main

import (
	"bytes"
	"fmt"
	"image/png"
	"os"
	"strings"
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
func selftest(w *mygo.Window, loaded <-chan struct{}) {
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
	// 最初の四角は (40,40) から 240×160。真ん中は (160,120)、背景は (20,20)
	if box, back := light(160, 120), light(20, 20); box < 200 || back > 80 || back < 20 {
		return fmt.Sprintf("キャンバスに画面の四角が出ていない（四角の明るさ %d、背景の明るさ %d）", box, back)
	}
	return ""
}
