// 利用者のリポジトリには何も足さず外から差す。枠は「いま動いているコードの指紋」を名乗る
import { createHash } from "node:crypto"; import { readFileSync, statSync } from "node:fs"; import { relative, isAbsolute } from "node:path";
import type { Plugin } from "vite";
const hash = (c: string) => createHash("sha1").update(c).digest("hex").slice(0, 16);
export function evidence(root: string, selfHeal = false, rescue = !process.env.NO_RESCUE): Plugin[] {
  const mine = (id: string) => { const p = id.split("?")[0]!; if (!isAbsolute(p)) return; const f = relative(root, p); return f.startsWith("..") || f.includes("node_modules") || !/\.(tsx?|jsx?|css)$/.test(f) ? undefined : f; };
  const taken = new Map<string, { h: string; t: number; pre: Record<string, string> }>(), used = new Map<string, string[]>(), had = new Map<string, Set<string>>();   // Viteが読んだ中身
  const rd = (f: string) => { try { return hash(readFileSync(f, "utf8")); } catch { return ""; } };
  return [{ name: "ev-in", enforce: "pre", transform: { order: "pre", handler(code, id) { if (!mine(id)) return; const pre: Record<string, string> = {}; for (const d of used.get(id) ?? []) pre[d] = rd(d); if (process.env.TRACE && id.includes("Button")) console.error("T", (performance.now()|0), "変換", id.split("/").pop(), code.length, hash(code)); taken.set(id, { h: hash(code), t: Date.now(), pre }); } },
    configureServer(s) {
      // 消えて戻ったファイル（ブランチの切り替えなど）は、TailwindのCSSの材料から外れたままになる。作り直させる
      let again: any; if (rescue) for (const e of ["add", "unlink"] as const) s.watcher.on(e, f => { if (!mine(f)) return; clearTimeout(again); again = setTimeout(() => { for (const c of used.keys()) s.watcher.emit("change", c.split("?")[0]!); }, 40); });
      if (!selfHeal) return; // Vite(chokidar)は同じファイルの50ms以内の2回目の知らせを捨てる。少し後に自分で読み直す
      const seen = new Map<string, string>(), late = new Map<string, any>();
      s.watcher.on("change", f => { seen.set(f, rd(f)); clearTimeout(late.get(f)); late.set(f, setTimeout(() => { if (rd(f) !== seen.get(f)) s.watcher.emit("change", f); }, 60)); }); } },
  { name: "ev-out", enforce: "post", transform: { order: "post", handler(code, id) {
      const f = mine(id), k = taken.get(id); if (!f || !k || process.env.NOEV) return;
      if (!f.endsWith(".css")) return { code: `${code}\n;globalThis.__ev?.(${JSON.stringify(f)},${JSON.stringify(k.h)},undefined,${JSON.stringify(rescue && code.includes("import.meta.hot.accept(") ? "/" + f : "")},import.meta.hot,import.meta.url);`, map: null };
      // CSSは、自分だけでなく材料（@import、Tailwindが読んだ部品）の指紋も名乗る。作っている間に変わった材料は「?」
      const deps: Record<string, string> = {}, ds: string[] = [];
      for (const d of (this as any)._addedImports ?? []) { const g = mine(d); if (!g || g === f || g.includes("*")) continue; let st; try { st = statSync(d); } catch { continue; } if (!st.isFile()) continue;
        ds.push(d); const h = rd(d); deps[g] = (d in k.pre ? k.pre[d] === h : st.mtimeMs < k.t - 5) ? h : "?" + h; }
      const ever = had.get(id) ?? new Set<string>(); had.set(id, ever); for (const g of ever) if (!(g in deps)) deps[g] = "?gone"; for (const g in deps) ever.add(g); // 前は材料だったのに今は無い物は「まだ」と名乗る
      used.set(id, ds);
      if (!code.includes("__vite__updateStyle")) return; // ?direct（<link>）は別に扱う
      return { code: `${code}\n;globalThis.__ev?.(${JSON.stringify(f)},${JSON.stringify(k.h)},${JSON.stringify(deps)});`, map: null };
    } },
    transformIndexHtml: { order: "pre", handler: () => [{ tag: "script", injectTo: "head-prepend", children: `(()=>{const js={},css={};let q=0;
const now=()=>{const o={...js};for(const c in css)o[c]=css[c].h;for(const c in css){for(const d in css[c].deps){const h=css[c].deps[d];if(d in o){if(o[d]!==h)o[d]="mixed"}else if(d.endsWith(".css"))o[d]=h}}return o};
const tell=()=>{if(q)return;q=1;let d=0;const go=()=>{if(d)return;d=1;q=0;parent.postMessage({t:"ev",ev:now(),raw:js,peek:globalThis.__peek?.()},"*")};requestAnimationFrame(()=>requestAnimationFrame(go));setTimeout(go,200)};
const run={},own=new Set();
globalThis.__ev=(f,h,deps,acc,hot,url)=>{if(hot){hot.on("vite:beforeUpdate",p=>{for(const u of p.updates)if(u.path===u.acceptedPath)own.add(u.path+"@"+u.timestamp)})}
if(!deps){run[f]=(run[f]||0)+1;if(acc&&run[f]>1&&!own.has(acc+"@"+url.split("t=")[1])){parent.postMessage({t:"rescue",f},"*");setTimeout(()=>location.reload(),0);return}}
if(deps)css[f]={h,deps};else js[f]=h;tell()};globalThis.__evNow=now;
if(${process.env.NOEV ? 1 : 0})setInterval(tell,200);addEventListener("message",e=>{if(e.source!==parent)return;if(e.data==="ask")tell()});})()` }] } }];
}
