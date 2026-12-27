// 本体のEffect版。約束を守る所（kernel.ts）はそのまま。Effectは「長く動く物」だけ: AIの子プロセス、くり返し、入出力、終わり方
import { BunRuntime, BunServices } from "@effect/platform-bun"; import { Database } from "bun:sqlite"; import { Effect, FiberMap, Schedule, Stream } from "effect"; import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { watch, utimesSync } from "node:fs"; import { join } from "node:path"; import { Kernel, type Conn } from "./kernel"; import { realFs, hash } from "./realfs";
const [root, dbfile, aiMs = "300"] = process.argv.slice(2) as [string, string, string?];
let buf: string[] = [], sched = false; const out = (l: string) => { buf.push(l); if (!sched) { sched = true; queueMicrotask(() => { sched = false; process.stdout.write(buf.join("\n") + "\n"); buf = []; }); } };
const main = Effect.gen(function* () {
  const db = yield* Effect.acquireRelease(Effect.sync(() => { const d = new Database(dbfile); d.exec("pragma locking_mode=exclusive; pragma journal_mode=wal; pragma synchronous=full; pragma fullfsync=1;"); return d; }), d => Effect.sync(() => d.close()));
  const ais = yield* FiberMap.make<string>(), run = yield* FiberMap.runtime(ais)<ChildProcessSpawner.ChildProcessSpawner>();
  const ask = (id: string, token: string, base: Record<string, string | null>) => Effect.scoped(Effect.gen(function* () {
    const edit = () => Object.fromEntries(Object.entries(base).map(([f, c]) => [f, (c ?? "") + `// <${id}>\n`]));
    if (aiMs === "0") { yield* Effect.sleep(Math.random() * 6); k.aiDone(id, token, edit()); return; }
    const sp = yield* ChildProcessSpawner.ChildProcessSpawner;
    const h = yield* sp.spawn(ChildProcess.make("sh", ["-c", `i=0; while [ $i -lt 10 ]; do echo part$i; sleep ${+aiMs / 10000}; i=$((i+1)); done; echo END`], { stdin: "ignore", detached: false, forceKillAfter: "100 millis" }));
    let s = ""; yield* h.stdout.pipe(Stream.decodeText(), Stream.runForEach(t => Effect.sync(() => { s += t; k.aiText(id, s.slice(-40)); })));
    if (s.includes("END")) k.aiDone(id, token, edit());
  })).pipe(Effect.catchCause(c => Effect.sync(() => { console.error("AI", String(c)); k.cancel(id); })));
  const k = new Kernel({ fs: realFs(root), db, hash, startAI: (id, token, base) => { run(id, ask(id, token, base)); }, killAI: id => { Effect.runFork(FiberMap.remove(ais, id)); } });
  for (const f of (process.env.FILES ?? "").split(",").filter(Boolean)) k.poke(f);
  yield* Effect.acquireRelease(Effect.sync(() => watch(join(root, "src"), () => k.poke())), w => Effect.sync(() => w.close()));
  yield* Effect.sync(() => k.poke()).pipe(Effect.repeat(Schedule.spaced("1 second")), Effect.forkScoped);
  const conns = new Map<string, Conn>();
  const line = (l: string) => {
    if (l === "ping") return out("pong"); const i = l.indexOf("\t"), id = l.slice(0, i), body = l.slice(i + 1);
    if (id === "!cancel") { k.cancel(body); return out("!ok\t" + body); }
    if (body === "+") { conns.set(id, k.connect(m => out(id + "\t" + JSON.stringify(m)))); return; }
    if (body === "-") { const c = conns.get(id); if (c) k.disconnect(c); conns.delete(id); return; }
    let m; try { m = JSON.parse(body); } catch { return; } const c = conns.get(id); if (c) k.recv(c, m);
  };
  out("ready");
  // 標準入力の受け取りはEffectの列に入れず、届いたその場で同期に行う（「止めて」が何かの後ろに並ばない）
  yield* Effect.callback<void>(resume => { let rest = ""; process.stdin.on("data", d => { rest += d; const ls = rest.split("\n"); rest = ls.pop()!; for (const l of ls) line(l); }); process.stdin.on("end", () => resume(Effect.void)); });
});
BunRuntime.runMain(Effect.scoped(main).pipe(Effect.provide(BunServices.layer), Effect.andThen(Effect.sync(() => process.exit(0)))) as any);
