// 本番の側（Fable 5.2の案に、?つきの読み取りを足したもの）: 伏せる場所を「本番の応答が入ってくる所」に移す。窓口（app/data.ts）は書き換えずに画面の中で動き、行き先だけ /__api（ツール）になる。
// リポジトリのコードは、ツールの中でも画面の中でも、本物の値に一度も触れない。
import path from "node:path"; import { parseSync } from "vite"; import { shapes } from "./shapes.mjs"; import { masker } from "./mask3.mjs"; import { CSP } from "./plugin.mjs";
export function entry({ root, types = "app/api.ts", read = "app/data.ts", write = "app/actions.ts", api, show = [], cookie = () => "", now = {} }) {
  const file = (f) => path.join(root, f); let sh, m = masker({ show }); const blocked = [];
  const routes = () => (sh ??= Object.entries(shapes("tsconfig.json", [types])[types].Api.p).map(([k, s]) => { const [me, all] = k.split(" "), [pa, qs = ""] = all.split("?"); return { k: `${me} ${pa}`, me, pa, qs: new Set(qs.split("&").filter(Boolean)), re: new RegExp("^" + pa.replace(/:\w+/g, "([^/]+)") + "$"), s }; }));
  const lits = (s, d = 0) => !s || d > 9 ? [] : s.k === "lit" ? [String(s.v)] : [...(Array.isArray(s.of) ? s.of : s.of ? [s.of] : []), ...Object.values(s.p ?? {})].flatMap((x) => lits(x, d + 1)); let L; const known = (v) => v === "" || m.known(v) || (L ??= new Set(routes().flatMap((r) => lits(r.s)))).has(v), strings = (v) => typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
  return { name: "data-proxy", enforce: "pre",
    resolveId: (id) => (id === "virtual:shapes" ? "\0shapes" : undefined), load: (id) => (id === "\0shapes" ? `export default ${JSON.stringify(shapes("tsconfig.json", ["ui/screens.tsx"], (n) => n.endsWith("Props"))["ui/screens.tsx"])}` : undefined),
    configureServer(s) { Object.defineProperty(now, "masker", { get: () => m }); Object.assign(now, { blocked, reset: (o) => (m = masker({ show, ...o })) }); s.watcher.on("change", (f) => { if (/\.ts$/.test(f)) sh = undefined; });
      s.middlewares.use(async (q, a, next) => { a.setHeader("content-security-policy", CSP);
        if (q.url.startsWith("/__photo/")) { a.setHeader("content-type", "image/svg+xml"); return a.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="hsl(${parseInt(q.url.slice(9))} 30% 75%)"/><circle cx="20" cy="16" r="7" fill="#fff"/><circle cx="20" cy="38" r="14" fill="#fff"/></svg>`); }
        if (!q.url.startsWith("/__api/")) return next(); let b = ""; for await (const d of q) b += d; a.setHeader("content-type", "application/json");
        const stop = (why) => { blocked.push({ why, m: q.method, p: q.url }); a.statusCode = 403; a.end("{}"); };
        if (q.headers.origin && q.headers.origin !== `http://${q.headers.host}`) return stop("ほかの所からの呼び出し");
        const u = new URL(q.url.slice(6), "http://x"); const r = routes().find((r) => r.me === q.method && r.re.test(u.pathname)); if (!r) return stop("一覧にない読み取り"); for (const [k, v] of u.searchParams) { if (!r.qs.has(k)) return stop("一覧にない条件 " + k); if (!known(v) && !/^\d{1,4}$/.test(v)) return stop("画面に出ていない値は本番へ送らない"); } const query = new URLSearchParams([...u.searchParams].map(([k, v]) => [k, m.unmask(v)])).toString();
        let segs; try { segs = u.pathname.match(r.re).slice(1).map(decodeURIComponent); } catch { return stop("読めない行き先"); } let body; try { body = b ? JSON.parse(b) : undefined; } catch { return stop("読めない本文"); }
        if (![...segs, ...strings(body)].every(known)) return stop("画面に出ていない値は本番へ送らない"); let i = 0; const real = r.pa.replace(/:\w+/g, () => encodeURIComponent(m.unmask(segs[i++])));
        try { const res = await fetch(api + real + (query && "?" + query), { method: q.method, redirect: "error", headers: { cookie: cookie(), ...(body !== undefined && { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(m.unmask(body)) });
          if (!res.ok) { a.statusCode = res.status; return a.end("{}"); } a.end(JSON.stringify(m.walk(r.s, await res.json(), r.k))); } catch { a.statusCode = 502; a.end("{}"); } }); },
    transform: { order: "pre", handler(code, id) { if (this.environment.name !== "client" || id.includes("?real")) return; const f = id.split("?")[0]; if (f !== file(read) && f !== file(write)) return; const names = parseSync(f, code).program.body.flatMap((n) => n.type !== "ExportNamedDeclaration" || !n.declaration ? [] : n.declaration.type === "FunctionDeclaration" ? [n.declaration.id.name] : n.declaration.declarations?.map((d) => d.id.name) ?? []);
      return names.map((n) => `export const ${n} = (...a) => window.__port(${JSON.stringify(f === file(read) ? "read" : "write")}, ${JSON.stringify(n)}, a);`).join("\n"); } } };
}
