// Convex のつなぎ: 読む(query)だけ通し、返事の値を替える。書く(mutation)と action は本番へ送らない
import WebSocket from "../ws.mjs"; import { desk, serve } from "./common.mjs";
const lits = (s, out = new Set()) => { if (!s) return out; if (s.k === "lit") out.add(s.v); for (const x of s.of ? [].concat(s.of) : []) lits(x, out); for (const x of Object.values(s.p ?? {})) lits(x, out); return out; };
export async function convex({ port, production, token, shapes = {}, show }) {
  const d = desk({ show }), NO = "デザインツールでは本番に書き込みません", literals = new Set(Object.values(shapes).flatMap((s) => [...lits(s)]));
  const special = (v) => Array.isArray(v) ? v.map(special) : v && typeof v === "object" ? ("$integer" in v || "$bytes" in v || "$float" in v ? null : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, special(x)]))) : v;
  const value = (path, v) => { const s = shapes[path]; v = special(v); return s ? d.walk(s, v, path) ?? null : d.infer(v, path); };
  const args = (a) => { if (!d.ok(a, literals)) throw 0; return d.unmask(a); };
  const onWs = (page) => {
    const up = new WebSocket(production.replace(/^http/, "ws") + "/api/1.52.0/sync"), wait = [], asked = new Map(), parts = []; let extra = 0;
    const send = (x) => { const t = JSON.stringify(x); up.readyState === 1 ? up.send(t) : wait.push(t); }, back = (x) => page.send(JSON.stringify(x));
    up.on("open", () => wait.splice(0).forEach((t) => up.send(t))); up.on("close", () => page.close()); up.on("error", () => page.close()); page.on("close", () => up.close());
    const ver = (v, n) => ({ ...v, identity: v.identity + n });
    page.on("message", (raw) => { const x = JSON.parse(raw);
      if (x.type === "Connect") { send({ ...x, maxObservedTimestamp: x.maxObservedTimestamp }); if (token) { send({ type: "Authenticate", tokenType: "User", value: token, baseVersion: 0 }); extra = 1; } }
      else if (x.type === "Authenticate") send({ type: "Authenticate", tokenType: token ? "User" : "None", ...(token ? { value: token } : {}), baseVersion: x.baseVersion + extra }); // アプリ側の鍵は使わない
      else if (x.type === "ModifyQuerySet") { const mods = []; for (const q of x.modifications) { if (q.type === "Remove") { mods.push(q); continue; } asked.set(q.queryId, q.udfPath.replace(/\.js:/, ":")); try { mods.push({ type: "Add", queryId: q.queryId, udfPath: q.udfPath, args: args(q.args), journal: q.journal }); } catch { d.log.refused.push(q.udfPath); mods.push({ type: "Add", queryId: q.queryId, udfPath: "__refused:x", args: [{}] }); } } send({ type: "ModifyQuerySet", baseVersion: x.baseVersion, newVersion: x.newVersion, modifications: mods }); }
      else if (x.type === "Mutation" || x.type === "Action") { d.log.blocked.push({ name: x.udfPath, args: x.args }); back({ type: x.type + "Response", requestId: x.requestId, success: false, result: NO, logLines: [] }); }
    });
    const down = (x) => {
      if (x.type === "TransitionChunk") { parts.push(x.chunk); if (parts.length === x.totalParts) down(JSON.parse(parts.splice(0).join(""))); return; }
      if (x.type === "Transition") return back({ ...x, startVersion: ver(x.startVersion, -Math.min(extra, x.startVersion.identity)), endVersion: ver(x.endVersion, -Math.min(extra, x.endVersion.identity)), modifications: x.modifications.map((q) => q.type === "QueryUpdated" ? { ...q, value: value(asked.get(q.queryId), q.value), logLines: [] } : q.type === "QueryFailed" ? { type: q.type, queryId: q.queryId, errorMessage: "本番で失敗しました", logLines: [], journal: q.journal } : q) });
      if (x.type === "Ping") return back(x); if (x.type === "AuthError" || x.type === "FatalError") return back({ ...x, error: "本番で失敗しました" });
    };
    up.on("message", (raw) => down(JSON.parse(raw)));
  };
  const onHttp = async (q, s, body) => { if (q.method !== "POST" || q.url !== "/api/query") { d.log.blocked.push({ name: q.method + " " + q.url }); s.statusCode = 403; return s.end(JSON.stringify({ status: "error", errorMessage: NO })); }
    const x = JSON.parse(body); let a; try { a = args(x.args); } catch { d.log.refused.push(x.path); s.statusCode = 403; return s.end("{}"); }
    const r = await (await fetch(production + "/api/query", { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ path: x.path, format: x.format, args: a }) })).json();
    s.setHeader("content-type", "application/json"); s.end(JSON.stringify(r.status === "success" ? { status: "success", value: value(x.path, r.value), logLines: [] } : { status: "error", errorMessage: "本番で失敗しました", logLines: [] })); };
  return { ...(await serve(port, { onHttp, onWs })), ...d };
}
