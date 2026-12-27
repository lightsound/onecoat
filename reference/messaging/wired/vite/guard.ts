import type { Plugin } from "vite"; import { existsSync, statSync } from "node:fs"; import { join, normalize } from "node:path";
/** path: 道の名前が秘密 / host: 名前（xxx.localhost）が秘密。どちらも、知らない相手には何も返さない。HMRのWebSocketも同じ門を通す */
export function guard(secret: string, mode: "path" | "host", cmd = false): Plugin { return { name: "guard", enforce: "pre", configureServer(s) {
  const knows = (q: any) => mode === "path" ? q.url.startsWith("/" + secret + "/") : (q.headers.host ?? "").split(":")[0] === secret + ".localhost";
  s.middlewares.use((q: any, r: any, next: any) => {
    const p = decodeURIComponent(q.url.split("?")[0]); r.setHeader("referrer-policy", "same-origin");
    if (!cmd && /__open-in-|__inspect/.test(p)) { r.statusCode = 403; return r.end("no"); }
    if (knows(q)) return next();
    // "/logo.svg" のように文字で書かれた画像など。自分の枠から来た、public の中の物だけを渡す（コードは渡さない）
    if (mode === "path" && process.env.PUB && q.headers["sec-fetch-site"] === "same-origin" && s.config.publicDir) { const f = normalize(join(s.config.publicDir, p)); if (f.startsWith(s.config.publicDir) && existsSync(f) && statSync(f).isFile()) { q.url = "/" + secret + q.url; return next(); } }
    r.statusCode = 403; r.end("no"); });
  const hs: any = s.httpServer; if (hs) { const add = hs.on.bind(hs); // 知らない相手のWebSocketは、Viteに渡す前に切る
    hs.prependListener("upgrade", (q: any, sock: any) => { if (!knows(q)) sock.destroy(); }); }
} }; }
