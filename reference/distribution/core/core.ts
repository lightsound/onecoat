import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Effect } from "effect";
import { Database } from "bun:sqlite";
import * as os from "node:os"; import * as path from "node:path"; import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import page from "./page.html" with { type: "text" };
// Finderから開いたアプリはターミナルのPATHを知らないので、ログインシェルに聞く
const shellPath = () => { const r = spawnSync(process.env.SHELL ?? "/bin/zsh", ["-ilc", 'printf "\\n__P__%s__P__" "$PATH"'], { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] }); return /__P__(.*)__P__/.exec(r.stdout ?? "")?.[1] ?? process.env.PATH ?? ""; };
const find = (bin: string, PATH: string) => { for (const d of PATH.split(":")) { const f = path.join(d, bin); try { fs.accessSync(f, fs.constants.X_OK); return f; } catch {} } };
const main = Effect.gen(function* () {
  const dir = process.env.DT_DATA ?? path.join(os.homedir(), ".dist-test"); fs.mkdirSync(dir, { recursive: true });
  const db = new Database(path.join(dir, "log.sqlite")); db.run("PRAGMA journal_mode=WAL"); db.run("create table if not exists runs(at text)"); db.run("insert into runs values (?)", [new Date().toISOString()]);
  const check = () => { const PATH = shellPath(); return ["claude", "codex", "node", "vp"].map((b) => { const f = find(b, PATH); const v = f ? spawnSync(f, ["--version"], { encoding: "utf8", timeout: 8000, env: { ...process.env, PATH } }) : undefined; return { name: b, path: f ?? null, version: v?.stdout?.trim().split("\n")[0] ?? null }; }); };
  const s = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (r) => new URL(r.url).pathname === "/check" ? Response.json({ runs: db.query("select count(*) n from runs").get(), tools: check(), guiPath: process.env.PATH }) : new Response(page, { headers: { "content-type": "text/html" } }) });
  console.log(`http://127.0.0.1:${s.port}/`);
  yield* Effect.promise(async () => { for await (const _ of process.stdin); }); // 外枠が閉じたら終わる
  s.stop(true); db.close(); process.exit(0);
});
BunRuntime.runMain(main.pipe(Effect.provide(BunServices.layer)) as any);
