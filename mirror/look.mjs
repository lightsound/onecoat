// 直したあとの「見た目の確かめ」（11番）。枠の中の小さなコードが、今の画面を自分で調べて、親に答える。AIは使わない。
// 見る物: 何も出ていない、エラー画面、押せないボタン（上に別の物が重なる、画面の外）、横へのはみ出し、文字切れ。
// 答えは {t:"looked", n, bad:[{revert, why}]}。revert は、Q17の答えの分け方（壊れる、何も出ない、押せないは戻す。崩れは見せるだけ）。
// 「何も出ていない」は、すぐには決めない。読み直したばかりの画面は、まだ描いている途中のことがある（2026-12-28、GitHubが貸すMacで、良い直しを「何も出ていない」と戻した）。3秒まで見直す。
// 見えない窓ではコマごとの知らせ（requestAnimationFrame）が来ないことがあるので、時間でも進む。
// 読みにくい色、名前の無いボタンや入力欄も見る（部品 axe-core。Q33の3）。これは見せるだけで、戻さない。
// 手本は reference/tests/browser/look.ts。
import fs from "node:fs";
import { fileURLToPath } from "node:url";

/** 読みにくい色などを調べる部品（axe-core）を、枠へ渡す道。Onecoat自身に入っている物を出す（相手のリポジトリの物は使わない、足さない） */
const AXE = "/__onecoat/axe.js";

const IN_FRAME = `(()=>{
const BLANK="画面に何も出ていない";
const seen=e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>=1&&r.height>=1&&s.visibility!=="hidden"&&s.display!=="none"};
const name=e=>e.tagName.toLowerCase()+((e.textContent||"").trim()?"「"+(e.textContent||"").trim().slice(0,20)+"」":"");
const look=()=>{const bad=[];const add=(revert,why)=>{if(!bad.some(b=>b.why===why))bad.push({revert,why})};
if(document.querySelector("vite-error-overlay"))add(true,"エラー画面が出ている");
const all=[...document.body.querySelectorAll("*")].filter(e=>!["SCRIPT","STYLE","VITE-ERROR-OVERLAY"].includes(e.tagName));
if(!all.some(e=>seen(e)&&((e.textContent||"").trim()||["IMG","SVG","CANVAS","VIDEO","INPUT","BUTTON"].includes(e.tagName.toUpperCase()))))add(true,BLANK);
const W=document.documentElement.clientWidth,H=document.documentElement.clientHeight;
if(document.documentElement.scrollWidth>W+1)add(false,"横にはみ出している");
for(const e of all){const s=getComputedStyle(e);
if(e.scrollHeight>e.clientHeight+2&&s.overflowY==="hidden"&&(e.textContent||"").trim())add(false,"文字が切れている: "+name(e));
if(!e.matches("button,a[href],input,select,textarea,summary,[role=button]")||e.disabled||!seen(e))continue;
const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;
if(x<0||y<0||x>=W||y>=H)continue;
const hit=document.elementFromPoint(x,y);
if(hit&&!e.contains(hit)&&!hit.contains(e)&&!(hit.closest("label")&&hit.closest("label").contains(e)))add(true,"押せない（上に別の物が重なっている）: "+name(e))}
return bad};
const WORDS={"color-contrast":"文字の色が読みにくい","label":"入力欄に名前が無い","select-name":"選ぶ欄に名前が無い","button-name":"ボタンに名前が無い","link-name":"リンクに名前が無い","aria-valid-attr":"読み上げ用の印が正しくない","aria-required-attr":"読み上げ用の印が足りない"};
let axe;const load=()=>axe||(axe=new Promise((ok,no)=>{const s=document.createElement("script");s.src=${JSON.stringify(AXE)};s.onload=()=>ok(window.axe);s.onerror=()=>no(new Error("axe を読めない"));document.head.append(s)}));
const more=async()=>{const a=await load();const r=await a.run(document,{runOnly:Object.keys(WORDS)});const out=[];
for(const v of r.violations)for(const n of v.nodes.slice(0,3)){const e=document.querySelector(n.target[0]);out.push({revert:false,why:WORDS[v.id]+(e?": "+name(e):"")})}return out};
addEventListener("message",e=>{const m=e.data;if(e.source!==parent||!m||typeof m!=="object"||m.t!=="look")return;
let done=0;const go=async()=>{if(done)return;done=1;let bad=[],err;try{bad=look();for(let i=0;i<15&&bad.some(b=>b.why===BLANK);i++){await new Promise(r=>setTimeout(r,200));bad=look()}for(const b of await more())if(!bad.some(x=>x.why===b.why))bad.push(b)}catch(x){err=String(x&&x.message||x).slice(0,200)}parent.postMessage({t:"looked",n:m.n,bad,err},"*")};
requestAnimationFrame(()=>requestAnimationFrame(go));setTimeout(go,250)});})();`;

/** Viteに差す部品。枠の先頭に、上のコードを入れる */
export function look() {
  const file = fileURLToPath(import.meta.resolve("axe-core/axe.min.js"));
  return {
    name: "onecoat-look",
    configureServer(server) {
      server.middlewares.use((q, r, next) => {
        if ((q.url ?? "").split("?")[0] !== AXE) return next();
        r.writeHead(200, { "content-type": "text/javascript", "cache-control": "max-age=3600" });
        fs.createReadStream(file).pipe(r);
      });
    },
    transformIndexHtml: { order: "pre", handler: () => [{ tag: "script", injectTo: "head-prepend", children: IN_FRAME }] },
  };
}
