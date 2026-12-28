// 「映った」と言うための証拠（15番）。枠は「いま動いているコードの指紋」を、親（Onecoatの窓）に名乗る。
// 相手のリポジトリには何も足さず、起こす役が外から差す。手本は reference/messaging/wired/vite/evidence.ts。
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** 中身の指紋（短くした sha1）。窓の側も同じ作り方で比べる */
const print = (code) => createHash("sha1").update(code).digest("hex").slice(0, 16);

const printOfFile = (file) => {
  if (!fs.existsSync(file)) return "";
  return print(fs.readFileSync(file, "utf8"));
};

/** 枠の先頭で動くコード。部品ごとの指紋を集めて、絵が出るころに親へまとめて送る。
 * 親が「このファイルは、今この指紋」（code）と言ってきたら、1.5秒待ち、自分がまだ古い指紋で動いていれば、自分で開き直す（15番） */
const IN_FRAME = `(()=>{const js={},css={};let waiting=0;
const now=()=>{const o={...js};for(const c in css)o[c]=css[c].h;for(const c in css){for(const d in css[c].deps){const h=css[c].deps[d];if(d in o){if(o[d]!==h)o[d]="mixed"}else if(d.endsWith(".css"))o[d]=h}}return o};
const tell=()=>{if(waiting)return;waiting=1;let done=0;const go=()=>{if(done)return;done=1;waiting=0;parent.postMessage({t:"ev",ev:now()},"*")};requestAnimationFrame(()=>requestAnimationFrame(go));setTimeout(go,200)};
const runs={},own=new Set();
globalThis.__ev=(f,h,deps,accepts,hot,url)=>{if(hot){hot.on("vite:beforeUpdate",p=>{for(const u of p.updates)if(u.path===u.acceptedPath)own.add(u.path+"@"+u.timestamp)})}
if(!deps){runs[f]=(runs[f]||0)+1;if(accepts&&runs[f]>1&&!own.has(accepts+"@"+url.split("t=")[1])){parent.postMessage({t:"rescue",f},"*");setTimeout(()=>location.reload(),0);return}}
if(deps)css[f]={h,deps};else js[f]=h;tell()};
addEventListener("message",e=>{if(e.source!==parent)return;if(e.data==="ask")return tell();
const m=e.data;if(!m||m.t!=="code"||typeof m.file!=="string")return;
setTimeout(()=>{const h=m.file in js?js[m.file]:css[m.file]&&css[m.file].h;if(h&&h!==m.print){parent.postMessage({t:"rescue",f:m.file},"*");location.reload()}},1500)});})();`;

/**
 * 指紋を差す部品2つ（読んだ直後に指紋を取る役と、最後に名乗りを足す役）。
 * @param {string} root 相手のリポジトリ（本当の場所）
 */
export function evidence(root) {
  /** 相手のリポジトリの中の、コードとCSSだけを見る。返すのは root からの道 */
  const mine = (id) => {
    const p = id.split("?")[0];
    if (!path.isAbsolute(p)) return undefined;
    const f = path.relative(root, p);
    if (f.startsWith("..") || f.includes("node_modules") || !/\.(tsx?|jsx?|css)$/.test(f)) return undefined;
    return f.split(path.sep).join("/");
  };
  /** Viteが読んだ中身の指紋と、そのときの材料の指紋 */
  const taken = new Map();
  /** CSSごとの材料（@import や、Tailwindが読んだ部品） */
  const used = new Map();
  /** CSSごとの、前に材料だった物 */
  const had = new Map();

  const into = {
    name: "onecoat-evidence-in",
    enforce: "pre",
    transform: {
      order: "pre",
      handler(code, id) {
        if (!mine(id)) return;
        const pre = {};
        for (const d of used.get(id) ?? []) pre[d] = printOfFile(d);
        taken.set(id, { h: print(code), t: Date.now(), pre });
      },
    },
    configureServer(server) {
      // 消えて戻ったファイル（ブランチの切り替えなど）は、TailwindのCSSの材料から外れたままになる。CSSを作り直させる
      let again;
      for (const e of ["add", "unlink"]) {
        server.watcher.on(e, (f) => {
          if (!mine(f)) return;
          clearTimeout(again);
          again = setTimeout(() => {
            for (const c of used.keys()) server.watcher.emit("change", c.split("?")[0]);
          }, 40);
        });
      }
    },
    transformIndexHtml: { order: "pre", handler: () => [{ tag: "script", injectTo: "head-prepend", children: IN_FRAME }] },
  };

  /** 材料1つの指紋。作っている間に変わった材料は「?」を付ける。材料に数えない物は undefined */
  const depPrint = (d, k) => {
    const st = fs.existsSync(d) ? fs.statSync(d) : undefined;
    if (!st?.isFile()) return undefined;
    const h = printOfFile(d);
    const same = d in k.pre ? k.pre[d] === h : st.mtimeMs < k.t - 5;
    return same ? h : "?" + h;
  };
  /** 前は材料だったのに今は無い物は「まだ」と名乗る */
  const withGone = (id, deps) => {
    const ever = had.get(id) ?? new Set();
    had.set(id, ever);
    for (const g of ever) if (!(g in deps)) deps[g] = "?gone";
    for (const g in deps) ever.add(g);
    return deps;
  };
  /** CSSは、自分だけでなく材料の指紋も名乗る。その材料の一覧を作り、使った材料を覚える */
  const cssDeps = (id, f, k, imports) => {
    const deps = {};
    const files = [];
    for (const d of imports) {
      const g = mine(d);
      const h = g && g !== f && !g.includes("*") ? depPrint(d, k) : undefined;
      if (h === undefined) continue;
      files.push(d);
      deps[g] = h;
    }
    used.set(id, files);
    return withGone(id, deps);
  };

  const out = {
    name: "onecoat-evidence-out",
    enforce: "post",
    transform: {
      order: "post",
      handler(code, id) {
        const f = mine(id);
        const k = taken.get(id);
        if (!f || !k) return;
        if (!f.endsWith(".css")) {
          const accepts = code.includes("import.meta.hot.accept(") ? "/" + f : "";
          return { code: `${code}\n;globalThis.__ev?.(${JSON.stringify(f)},${JSON.stringify(k.h)},undefined,${JSON.stringify(accepts)},import.meta.hot,import.meta.url);`, map: null };
        }
        const deps = cssDeps(id, f, k, this._addedImports ?? []);
        if (!code.includes("__vite__updateStyle")) return; // <link> で読む形（?direct）は、別に扱う
        return { code: `${code}\n;globalThis.__ev?.(${JSON.stringify(f)},${JSON.stringify(k.h)},${JSON.stringify(deps)});`, map: null };
      },
    },
  };
  return [into, out];
}
