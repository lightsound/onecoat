// 3つのつなぎで共通: 入口、伏せる、送ってよい値の確認、記録
import { WebSocketServer } from "../ws.mjs"; import http from "node:http"; import { masker } from "./mask3.mjs";
export const ANY = { k: "any" }, idName = (k) => /(^|[_.])id$|Id$/.test(k);
export function desk({ show = [] } = {}) {
  const m = masker({ show }), log = { blocked: [], refused: [], drift: m.problems };
  // 型がわからない値も必ず替える。番号だけの id はそのまま（結び付けに使うため）
  const infer = (v, path) => Array.isArray(v) ? v.map((x) => infer(x, path)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, infer(x, `${path}.${k}`)])) : typeof v === "number" && idName(path) ? v : v == null ? v : m.walk({ k: typeof v === "string" ? "str" : typeof v === "number" ? "num" : "bool" }, v, path);
  const okText = (v, lits) => v === "" || m.known(v) || lits.has(v) || /^\d{1,4}$/.test(v) || v === "true" || v === "false" || v === "null";
  const ok = (v, lits = new Set(), k = "") => typeof v === "string" ? okText(v, lits) : typeof v === "number" ? Math.abs(v) < 1e4 || idName(k) : Array.isArray(v) ? v.every((x) => ok(x, lits, k)) : v && typeof v === "object" ? Object.entries(v).every(([kk, x]) => ok(x, lits, kk)) : true;
  return { ...m, m, log, infer, ok, okText };
}
export function serve(port, { onHttp, onWs, protocols }) {
  const server = http.createServer(async (q, s) => { let b = ""; for await (const c of q) b += c; s.setHeader("access-control-allow-origin", "*"); s.setHeader("access-control-allow-headers", "*"); s.setHeader("access-control-allow-methods", "*"); s.setHeader("access-control-expose-headers", "content-range"); if (q.method === "OPTIONS") return s.end(); try { await onHttp(q, s, b); } catch { s.statusCode = 502; s.end('{"message":"読めませんでした"}'); } });
  const wss = new WebSocketServer({ server, ...(protocols ? { handleProtocols: (set) => protocols.find((p) => set.has(p)) ?? false } : {}) }); wss.on("connection", onWs);
  return new Promise((r) => server.listen(port, "127.0.0.1", () => r({ close: () => { wss.clients.forEach((c) => c.terminate()); server.close(); } })));
}
