import { Database } from "bun:sqlite"; import { rmSync } from "node:fs"; const f = "/tmp/w/rev/f/lk.db"; for (const x of ["", "-wal", "-shm"]) rmSync(f + x, { force: true });
if (process.argv[2] === "child") {}
const open = () => { const d = new Database(f); d.exec("pragma locking_mode=exclusive; pragma journal_mode=wal; pragma busy_timeout=0;"); d.exec("create table if not exists t(a); insert into t values(1);"); return d; };
const code = `import { Database } from "bun:sqlite"; const d = new Database("${f}"); d.exec("pragma busy_timeout=0; pragma locking_mode=exclusive;"); try { d.exec("pragma journal_mode=wal; create table if not exists t(a); insert into t values(2)"); console.log("開けた") } catch (e) { console.log("断られた: " + e.message) }`;
const run = () => Bun.spawnSync(["bun", "-e", code]).stdout.toString().trim();
const a = Bun.spawn(["bun", "-e", `import { Database } from "bun:sqlite"; const d = new Database("${f}"); d.exec("pragma locking_mode=exclusive; pragma journal_mode=wal; create table if not exists t(a); insert into t values(1)"); console.log("ok"); for(;;);`], { stdout: "pipe" });
await a.stdout.getReader().read(); console.log("古い本体が固まって残っている間:", run()); a.kill(9); await a.exited; console.log("古い本体を終わらせたあと:", run());
