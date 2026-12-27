// 直したあとの「見た目の確かめ」（11番）。枠の中の小さなコードが、今の画面を自分で調べて、親に答える。AIは使わない。
// 見る物: 何も出ていない、エラー画面、押せないボタン（上に別の物が重なる、画面の外）、横へのはみ出し、文字切れ。
// 答えは {t:"looked", n, bad:[{revert, why}]}。revert は、Q17の答えの分け方（壊れる、何も出ない、押せないは戻す。崩れは見せるだけ）。
// 見えない窓ではコマごとの知らせ（requestAnimationFrame）が来ないことがあるので、時間でも進む。
// 手本は reference/tests/browser/look.ts。読みにくい色などの検査（axe-core）は、部品の許可をもらってから足す。

const IN_FRAME = `(()=>{
const seen=e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>=1&&r.height>=1&&s.visibility!=="hidden"&&s.display!=="none"};
const name=e=>e.tagName.toLowerCase()+((e.textContent||"").trim()?"「"+(e.textContent||"").trim().slice(0,20)+"」":"");
const look=()=>{const bad=[];const add=(revert,why)=>{if(!bad.some(b=>b.why===why))bad.push({revert,why})};
if(document.querySelector("vite-error-overlay"))add(true,"エラー画面が出ている");
const all=[...document.body.querySelectorAll("*")].filter(e=>!["SCRIPT","STYLE","VITE-ERROR-OVERLAY"].includes(e.tagName));
if(!all.some(e=>seen(e)&&((e.textContent||"").trim()||["IMG","SVG","CANVAS","VIDEO","INPUT","BUTTON"].includes(e.tagName.toUpperCase()))))add(true,"画面に何も出ていない");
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
addEventListener("message",e=>{const m=e.data;if(e.source!==parent||!m||typeof m!=="object"||m.t!=="look")return;
let done=0;const go=()=>{if(done)return;done=1;let bad=[],err;try{bad=look()}catch(x){err=String(x&&x.message||x).slice(0,200)}parent.postMessage({t:"looked",n:m.n,bad,err},"*")};
requestAnimationFrame(()=>requestAnimationFrame(go));setTimeout(go,250)});})();`;

/** Viteに差す部品。枠の先頭に、上のコードを入れる */
export function look() {
  return { name: "onecoat-look", transformIndexHtml: { order: "pre", handler: () => [{ tag: "script", injectTo: "head-prepend", children: IN_FRAME }] } };
}
