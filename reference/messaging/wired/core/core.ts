// 本体。外枠とは標準入出力の1行1通だけで話す。ポートは開けない。 行 = 相手の番号 TAB 中身
import { Database } from "bun:sqlite"; import { watch, utimesSync } from "node:fs"; import { join } from "node:path";
import { Kernel, type Conn } from "./kernel"; import { realFs, hash } from "./realfs";
const [root, dbfile, aiMs = "300"] = process.argv.slice(2);
const db = new Database(dbfile!); db.exec("pragma locking_mode=exclusive; pragma journal_mode=wal; pragma synchronous=full; pragma fullfsync=1;");
console.log = console.error; let buf: string[] = [], sched = false;
const out = (l: string) => { buf.push(l); if (!sched) { sched = true; queueMicrotask(() => { sched = false; process.stdout.write(buf.join("\n") + "\n"); buf = []; }); } };
const ai = new Map<string, any>();
const k = new Kernel({ fs: realFs(root!), db, hash,
  startAI(id, token, base) {
    if (aiMs === "0") { setTimeout(() => { const after: any = {}; for (const f in base) after[f] = (base[f] ?? "") + `// <${id}>\n`; k.aiDone(id, token, after); }, Math.random() * 6); return; } // にせのAI: 別プロセスで少しずつ字を出し、最後に直しを返す
    const p = Bun.spawn(["sh", "-c", `i=0; while [ $i -lt 10 ]; do echo part$i; sleep ${+aiMs / 10000}; i=$((i+1)); done; echo END`], { stdout: "pipe", stdin: "ignore" }); ai.set(id, p);
    (async () => { let s = ""; for await (const c of p.stdout) { s += new TextDecoder().decode(c); k.aiText(id, s.slice(-40)); } ai.delete(id); if (!s.includes("END")) return;
      const after: any = {}; for (const f in base) after[f] = (base[f] ?? "") + `// <${id}>\n`; k.aiDone(id, token, after); })();
  }, killAI(id) { ai.get(id)?.kill(9); } });
for (const f of (process.env.FILES ?? "").split(",").filter(Boolean)) k.poke(f);
watch(join(root!, "src"), () => k.poke()); setInterval(() => k.poke(), 1000);
// 枠が古い指紋を名乗り続けたら、ファイルの時刻だけを新しくしてViteにもう一度知らせる
const late = new Map<string, { h: string; t: number; n: number }>(); let frames: Record<string, string> = {};
if (!process.env.NO_NUDGE) setInterval(() => { for (const r of k.rows(-1)) if (r.t === "file") { const f = r.k.slice(5); if (r.shown || !(f in frames) || frames[f] === r.hash) { late.delete(f); continue; }
  const o = late.get(f); if (!o || o.h !== r.hash) { late.set(f, { h: r.hash, t: Date.now(), n: 0 }); continue; }
  if (Date.now() - o.t > 400 && o.n < 5) { o.t = Date.now(); o.n++; const now = new Date(); try { utimesSync(join(root!, f), now, now); console.error("nudge", f, o.n); } catch {} } } }, 100);
const conns = new Map<string, Conn>();
let rest = ""; process.stdin.on("data", d => { rest += d; const ls = rest.split("\n"); rest = ls.pop()!; for (const l of ls) line(l); });
process.stdin.on("end", () => { for (const p of ai.values()) p.kill(9); process.exit(0); });  // 外枠が消えたら自分も終わる
function line(l: string) {
  if (l === "ping") return out("pong");
  const i = l.indexOf("\t"), id = l.slice(0, i), body = l.slice(i + 1);
  if (id === "!cancel") { k.cancel(body); return out("!ok\t" + body); }
  if (body === "+") { conns.set(id, k.connect(m => out(id + "\t" + JSON.stringify(m)))); return; }
  if (body === "-") { const c = conns.get(id); if (c) k.disconnect(c); conns.delete(id); return; }
  if (body.startsWith("!flood")) { const n = +body.slice(6); for (let j = 0; j < n; j++) out(id + "\t" + JSON.stringify({ t: "live", id: "flood", text: j + ":" + "x".repeat(200) })); return; }
  let m; try { m = JSON.parse(body); } catch { return; } const c = conns.get(id); if (m.t === "have" && m.frames) frames = m.frames; if (c) k.recv(c, m);
}
if (process.env.SPIN) process.on("SIGUSR2", () => { for (;;); });
out("ready");
