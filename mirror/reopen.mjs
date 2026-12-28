// 直したあとに消える「開いていた所」を、同じ操作をやり直して開き直す（Q21の答え）。
// 部品を直すと、その部品の中の状態（開いた欄、選んだタブ）は消える（C-5）。枠の中の小さなコードが、
// 人の操作のたびに「いま開いている所」を覚え、コードが替わった知らせ（onecoat:hot。host.mjs）が来たら、閉じてしまった所だけを開き直す。
// 相手のリポジトリには何も足さない。入力途中の文字は戻さない（持ち主に伝えてある）。
// 見る物: <details>、aria-expanded の付いた物（押して開く欄やメニュー）、選んだタブ（role="tab" の aria-selected）。
// 同じ物かどうかは、id、無ければ「種類と、見出しの文字と、何番目か」で決める（直しで見出しの文字が変わった所は、開き直せない）。
// 枠ごと読み直されたとき（指紋が古いときの開き直しなど）は、消える直前に覚えた物を、5秒以内なら使う。

const IN_FRAME = `(()=>{const SEL='details,[aria-expanded],[role="tab"][aria-selected]',KEY="onecoat-open "+location.pathname;
const isOpen=el=>el.tagName==="DETAILS"?el.open:el.getAttribute("aria-expanded")==="true"||el.getAttribute("aria-selected")==="true";
const label=el=>(el.tagName==="DETAILS"?el.querySelector("summary")||el:el).textContent.trim().slice(0,40);
const keys=()=>{const seen={},out=[];for(const el of document.querySelectorAll(SEL)){const base=el.id?"#"+el.id:el.tagName+"|"+(el.getAttribute("aria-controls")||label(el));seen[base]=(seen[base]||0)+1;out.push([base+"|"+seen[base],el])}return out};
let open=new Set(),busy=0,soon=0;
const scan=()=>{if(!busy)open=new Set(keys().filter(([,el])=>isOpen(el)).map(([k])=>k))};
const later=()=>{clearTimeout(soon);soon=setTimeout(scan,60)};
for(const ev of ["click","keyup","toggle"])addEventListener(ev,later,true);
const redo=ms=>{busy++;const end=Date.now()+ms,done=new WeakSet();let did=0;
const step=()=>{for(const [k,el] of keys()){if(!open.has(k)||isOpen(el)||done.has(el))continue;done.add(el);did++;if(el.tagName==="DETAILS")el.open=true;else el.click()}
if(Date.now()<end)return setTimeout(step,50);busy--;scan();if(did)parent.postMessage({t:"reopened",n:did},"*")};step()};
addEventListener("onecoat:hot",e=>{let m;try{m=JSON.parse(e.detail)}catch{return}if(m&&m.type==="update"){clearTimeout(soon);scan();redo(2000)}});
addEventListener("pagehide",()=>{scan();try{sessionStorage.setItem(KEY,JSON.stringify({at:Date.now(),open:[...open]}))}catch{}});
try{const s=JSON.parse(sessionStorage.getItem(KEY)||"null");sessionStorage.removeItem(KEY);if(s&&Date.now()-s.at<5000&&s.open.length){open=new Set(s.open);redo(3000)}}catch{}})();`;

/** Viteに差す部品。枠の先頭に、上のコードを入れる */
export function reopen() {
  return { name: "onecoat-reopen", transformIndexHtml: { order: "pre", handler: () => [{ tag: "script", injectTo: "head-prepend", children: IN_FRAME }] } };
}
