// 「1か所を指す」ための、枠の中の小さなコード（13番）。親（Onecoatの窓）が「この場所」と言うと、
// そこにある要素の印（data-onecoat-src。marks.mjs）を答え、その要素を枠で囲む。相手のリポジトリには何も足さない。
import { MARK } from "./marks.mjs";

const IN_FRAME = `(()=>{let box=null;const clear=()=>{if(box)box.remove();box=null};
addEventListener("message",e=>{const m=e.data;if(e.source!==parent||!m||typeof m!=="object")return;
if(m.t==="unpoint")return clear();if(m.t!=="point")return;clear();
const hit=document.elementFromPoint(m.x,m.y);const el=hit&&hit.closest("[${MARK}]");
if(!el){parent.postMessage({t:"pointed",n:m.n,at:null},"*");return}
const r=el.getBoundingClientRect();box=document.createElement("div");
box.style.cssText="position:fixed;left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px;outline:3px solid #2563eb;outline-offset:1px;pointer-events:none;z-index:2147483647";
document.documentElement.append(box);
parent.postMessage({t:"pointed",n:m.n,at:el.getAttribute("${MARK}"),tag:el.tagName.toLowerCase()},"*")});})();`;

/** Viteに差す部品。枠の先頭に、上のコードを入れる */
export function point() {
  return { name: "onecoat-point", transformIndexHtml: { order: "pre", handler: () => [{ tag: "script", injectTo: "head-prepend", children: IN_FRAME }] } };
}
