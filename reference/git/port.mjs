// 10番 entry.mjs の差し替え部分をそのまま（場所の見分けは path.join(root,f)）。窓口の答えは window.__port。CSP も10番のもの
import path from "node:path";
export const CSP = "default-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; img-src 'self' data:; form-action 'none'; frame-src 'self'; object-src 'none'; base-uri 'none'";
export const names = (f, code) => [...code.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g)].map((m) => m[1]);
export const fake = (kind) => (n) => `export const ${n} = async (...a) => ${kind === "read" ? '["見本の花子"]' : "undefined"};`;
export function port({ root, match, read = "app/data.ts", write = "app/actions.ts" }) { const file = (f) => path.join(root, f); const is = match ?? ((id, f) => id === file(f));
  return { name: "data-proxy", enforce: "pre",
    configureServer(s) { s.middlewares.use((q, a, next) => { a.setHeader("content-security-policy", CSP); if (!q.url.startsWith("/__api/")) return next(); a.setHeader("content-type", "application/json"); a.end(JSON.stringify(["伏せた値"])); }); },
    transform: { order: "pre", handler(code, id) { if (this.environment.name !== "client" || id.includes("?real")) return; const f = id.split("?")[0]; if (!is(f, read) && !is(f, write)) return; return names(f, code).map(fake(is(f, read) ? "read" : "write")).join("\n"); } } }; }
