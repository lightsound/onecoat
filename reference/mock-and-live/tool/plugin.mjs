// 窓口のファイルを、画面側では「ツールに聞く」だけの関数に差し替え、本物はツールの中で動かす。
import path from "node:path"; import { parseSync, createServerModuleRunner } from "vite"; import { AsyncLocalStorage } from "node:async_hooks";
import { shapes } from "./shapes.mjs"; import { masker } from "./mask.mjs";
export const CSP = "default-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; img-src 'self' data:; form-action 'none'; frame-src 'self'; object-src 'none'; base-uri 'none'";
export function port({ root, read = "app/data.ts", write = "app/actions.ts", api, show = [], reads = [], cookie = () => "", csp = true, now = {} }) {
  const file = (f) => path.join(root, f), als = new AsyncLocalStorage(); let sh, m = masker({ show }), runner; const blocked = [];
  const real = globalThis.fetch;
  const gate = async (input, init) => { const fn = als.getStore(); if (!fn) return real(input, init); const q = new Request(input, init), u = new URL(q.url);
    const stop = (why) => { blocked.push({ fn, why, m: q.method, p: u.pathname }); throw new Error("本番への変更を止めました"); };
    if (u.origin !== api) stop("別の行き先"); if ([...q.headers.keys()].some((h) => /method-override/i.test(h))) stop("方法の上書き"); if (!reads.some((r) => { const [me, pa] = r.split(" "); return me === q.method && new RegExp("^" + pa.replace(/:\w+/g, "[^/]+") + "$").test(u.pathname); })) stop("許していない読み取り");
    q.headers.set("cookie", cookie()); return real(new Request(q, { redirect: "error" })); };
  return { name: "data-port", enforce: "pre",
    resolveId: (id) => (id === "virtual:shapes" ? "\0shapes" : undefined), load: (id) => (id === "\0shapes" ? `export default ${JSON.stringify(shapes("tsconfig.json", ["ui/screens.tsx"], (n) => n.endsWith("Props"))["ui/screens.tsx"])}` : undefined),
    configureServer(s) { globalThis.fetch = gate; runner = createServerModuleRunner(s.environments.ssr); const types = () => (sh = read === "none" ? {} : shapes("tsconfig.json", [read])[read]); types(); s.watcher.on("change", (f) => { if (/\.ts$/.test(f)) sh = undefined; });
      Object.defineProperty(now, "masker", { get: () => m }); Object.assign(now, { blocked, types, reset: (o) => (m = masker({ show, ...o })), call });
      async function call(name, args) { sh ?? types(); const t = sh[name]; if (t?.k !== "fn") throw new Error("窓口にない名前"); const mod = await runner.import(file(read)); const v = await als.run(name, () => mod[name](...m.unmask(args))); return m.walk(t.r, JSON.parse(JSON.stringify(v ?? null)), name); }
      s.middlewares.use(async (q, a, next) => { if (csp) a.setHeader("content-security-policy", CSP);
        if (q.url.startsWith("/__photo/")) { a.setHeader("content-type", "image/svg+xml"); const h = parseInt(q.url.slice(9)); return a.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="hsl(${h} 30% 75%)"/><circle cx="20" cy="16" r="7" fill="#fff"/><circle cx="20" cy="38" r="14" fill="#fff"/></svg>`); }
        if (q.url !== "/__port" || q.method !== "POST") return next(); let b = ""; for await (const d of q) b += d; a.setHeader("content-type", "application/json");
        try { const { name, args } = JSON.parse(b); a.end(JSON.stringify({ value: await call(name, args) })); } catch (e) { a.statusCode = 502; a.end(JSON.stringify({ error: String(e.message).replace(/\/v2\S*/g, "").slice(0, 80) })); } }); },
    transform: { order: "pre", handler(code, id) { if (this.environment.name !== "client") return; const f = id.split("?")[0]; if (f !== file(read) && f !== file(write)) return; const names = parseSync(f, code).program.body.flatMap((n) => n.type !== "ExportNamedDeclaration" || !n.declaration ? [] : n.declaration.type === "FunctionDeclaration" ? [n.declaration.id.name] : n.declaration.declarations?.map((d) => d.id.name) ?? []);
      return names.map((n) => `export const ${n} = (...a) => window.__port(${JSON.stringify(f === file(read) ? "read" : "write")}, ${JSON.stringify(n)}, a);`).join("\n"); } } };
}
