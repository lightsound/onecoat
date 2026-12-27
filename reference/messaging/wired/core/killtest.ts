// 本物のプロセス・本物のファイル・本物のSQLiteで、本体を乱数の時刻に kill -9 する
import { Database } from "bun:sqlite"; import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs"; import { join } from "node:path";
import { Replica } from "./client"; import { hash } from "./realfs"; import type { Up } from "./proto";
const N = +(process.argv[2] ?? 100), dir = mkdtempSync("/tmp/w/rev/f/kt-"); mkdirSync(join(dir, "src")); mkdirSync(join(dir, ".git"));
const F = ["src/a.ts", "src/b.ts", "src/c.ts"]; const human = new Map<string, string>(); let u = 0, midc = 0;
const hw = (f: string) => { let cur = ""; try { cur = readFileSync(join(dir, f), "utf8"); } catch {} const c = (Math.random() < .5 || cur.length > 4000 ? "" : cur) + `// H${++u}\n`; writeFileSync(join(dir, f), c); human.set(f, c); };
F.forEach(hw); const dbf = join(dir, "t.db"); let boots: number[] = [], kills = 0, bad = 0, asked: string[] = []; const outbox = new Map<string, Up>();
for (let r = 0; r <= N; r++) {
  const t0 = performance.now(); const last = r === N;
  const p = Bun.spawn([...(process.env.CORE ?? "bun core.ts").split(" "), dir, dbf, "0"], { stdin: "pipe", stdout: "pipe", stderr: "inherit", cwd: import.meta.dir, env: { ...process.env, FILES: F.join(",") } });
  let dead = false; const send = (l: string) => { if (dead) return; try { p.stdin.write(l + "\n"); p.stdin.flush(); } catch {} };
  const seenF = () => Object.fromEntries(F.map(f => [f, hash(readFileSync(join(dir, f), "utf8"))]));
  const ui = new Replica(m => send("1\t" + JSON.stringify(m)), outbox, seenF, () => performance.now());
  const ready = Promise.withResolvers<void>();
  (async () => { let s = ""; for await (const c of p.stdout) { s += new TextDecoder().decode(c); const ls = s.split("\n"); s = ls.pop()!; for (const l of ls) { if (l === "ready") { ready.resolve(); continue; } if (l.startsWith("1\t")) ui.recv(JSON.parse(l.slice(2))); } } ready.resolve(); })();
  await ready.promise; boots.push(performance.now() - t0); send("1\t+"); ui.beat();
  const end = performance.now() + (last ? 1500 : Math.random() * 60);
  while (performance.now() < end) {
    if (!last) { const x = Math.random(); if (x < .5) { const id = `k${r}_${++u}`; asked.push(id); ui.do({ t: "start", id, file: F[0]!, files: F.filter(() => Math.random() < .6).concat(F[2]!).filter((v, i, a) => a.indexOf(v) === i) }); } else if (x < .7 && asked.length) ui.do({ t: "cancel", id: asked[asked.length - 1 - Math.floor(Math.random() * Math.min(5, asked.length))]! }); else if (x < .75) hw(F[Math.floor(Math.random() * 3)]!); }
    else ui.beat(); await Bun.sleep(last ? 100 : Math.random() * 6);
  }
  if (last) { const runs = new Map<string, number>(); for (const id of asked) { const w = ui.say(id); runs.set(w, (runs.get(w) ?? 0) + 1); } console.log("最後の言葉", Object.fromEntries(runs), "送信箱の残り", outbox.size); }
  dead = true; p.kill(9); kills++; await p.exited;
  if (!last) { const d = new Database(dbf); midc += d.query<any, []>("select count(*) n from run where state in ('applying','reverting')").get().n; d.close(); if (Math.random() < .3) hw(F[Math.floor(Math.random() * 3)]!); }
}
const db = new Database(dbf); const runs = db.query<any, []>("select w.*,r.state from wr w join run r on r.id=w.run").all();
for (const f of F) { let cur: any = readFileSync(join(dir, f), "utf8"), n = 0; for (const r of runs) if (r.file === f && ["stopped", "interrupted", "conflict"].includes(r.state) && cur.includes(`<${r.run}>`)) { bad++; console.log("残った", r.run, r.state, f); }
  while (cur !== human.get(f)) { const r = runs.find(r => r.file === f && ["done", "kept"].includes(r.state) && r.after === cur); if (!r || n++ > 9999) { bad++; console.log("説明できない", f); break; } cur = r.before; } }
const mid = midc; const st = db.query<any, []>("select state,count(*) n from run group by state").all(); boots.sort((a, b) => a - b);
console.log({ kills, 書いている最中に落ちた: mid, asked: asked.length, bad, 状態: Object.fromEntries(st.map(s => [s.state, s.n])), 残りの一時ファイル: readdirSync(join(dir, ".git/tool-tmp")).length, 取り置き: db.query<any, []>("select count(*) n from saved").get().n, 起動ms: { p50: +boots[boots.length >> 1]!.toFixed(0), max: +boots.at(-1)!.toFixed(0) } });
