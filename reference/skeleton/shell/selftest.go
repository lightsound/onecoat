package main

import (
	"fmt"
	"os"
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
func selftest(w *mygo.Window) {
	for _, js := range []string{ask, again} {
		time.Sleep(500 * time.Millisecond)
		v, err := mygo.EvalAs[string](w.Page(), js)
		if err != nil || v != "ok" {
			fmt.Println("通しでだめ:", v, err)
			os.Exit(1)
		}
		w.Page().Reload()
	}
	fmt.Println("通しOK")
	mygo.App.Quit()
}
