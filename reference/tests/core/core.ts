// ツール本体の中心部分の見本: AIに頼む → ファイルに当てる → 確認 → だめなら戻す。止める、取り消す、記録する。
import { Context, Duration, Effect, Layer, Schema, Semaphore } from "effect"; import { Database } from "bun:sqlite";
export class AiError extends Schema.TaggedError<AiError>()("AiError", { why: Schema.String }) {}
export type Edit = { file: string; text: string };
export type Was = { file: string; text: string | null };
export class Ai extends Context.Service<Ai, { ask: (text: string, problems: string[]) => Effect.Effect<Edit[], AiError> }>()("Ai") {}
export class Files extends Context.Service<Files, { read: (f: string) => Effect.Effect<string | null>; write: (f: string, t: string | null) => Effect.Effect<void>; snapshot: Effect.Effect<Map<string, string | null>> }>()("Files") {}
export class Check extends Context.Service<Check, { run: Effect.Effect<string[]> }>()("Check") {}
export type Row = { id: string; text: string; state: "working" | "done" | "failed" | "stopped" | "undone"; before: string | null; after: string | null };
export class Store extends Context.Service<Store, { put: (r: Row) => Effect.Effect<void>; get: (id: string) => Effect.Effect<Row | null>; all: Effect.Effect<Row[]> }>()("Store") {}
export const sqlite = (path: string) => Layer.effect(Store, Effect.acquireRelease(Effect.sync(() => { const db = new Database(path); db.run("PRAGMA journal_mode=WAL"); db.run("PRAGMA busy_timeout=3000"); db.run("CREATE TABLE IF NOT EXISTS work(id TEXT PRIMARY KEY, text TEXT, state TEXT, before TEXT, after TEXT)"); return db; }), (db) => Effect.sync(() => db.close())).pipe(Effect.map((db) => ({
  put: (r: Row) => Effect.sync(() => { db.query("INSERT INTO work VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state, before=excluded.before, after=excluded.after").run(r.id, r.text, r.state, r.before, r.after); }),
  get: (id: string) => Effect.sync(() => db.query("SELECT * FROM work WHERE id=?").get(id) as Row | null), all: Effect.sync(() => db.query("SELECT * FROM work ORDER BY rowid").all() as Row[]) }))));
export class Core extends Context.Service<Core, { request: (id: string, text: string) => Effect.Effect<Row["state"]>; undo: (id: string) => Effect.Effect<"ok" | "changed" | "nothing"> }>()("Core") {
  static layer = Layer.effect(Core, Effect.gen(function* () {
    const ai = yield* Ai, files = yield* Files, check = yield* Check, store = yield* Store, one = yield* Semaphore.make(1);
    const LIMIT = Duration.seconds(60);
    // 自分が書いた中身のままのファイルだけ、元に戻す（人があとから保存した物は触らない）
    const restore = (before: Was[], edits: Edit[]) => Effect.forEach(before, (b) => Effect.gen(function* () { const mine = edits.filter((e) => e.file === b.file).at(-1)?.text; const now = yield* files.read(b.file); if (now === mine && now !== b.text) yield* files.write(b.file, b.text); }), { discard: true });
    const tryEdits = (edits: Edit[], seen: Map<string, string | null>, save: (b: Was[]) => Effect.Effect<void>) => Effect.gen(function* () {
      const before: Was[] = []; for (const f of new Set(edits.map((e) => e.file))) { const text = yield* files.read(f); if (seen.has(f) && seen.get(f) !== text) return yield* Effect.fail({ problems: [`${f} は、考えている間に変わりました`] }); before.push({ file: f, text }); }
      yield* save(before); const last = new Map(edits.map((e) => [e.file, e.text]));
      yield* Effect.forEach([...last], ([f, t]) => files.write(f, t), { discard: true }).pipe(Effect.andThen(check.run.pipe(Effect.timeoutOrElse({ duration: LIMIT, orElse: () => Effect.succeed(["確かめる道具が60秒で終わりませんでした"]) }))), Effect.flatMap((p) => p.length ? Effect.fail({ problems: p }) : Effect.void), Effect.onExit((x) => x._tag === "Failure" ? restore(before, edits) : Effect.void));
      return before; });
    const request = (id: string, text: string) => Effect.gen(function* () {
      const row = (state: Row["state"], before: Was[] | null = null, after: Edit[] | null = null) => store.put({ id, text, state, before: before && JSON.stringify(before), after: after && JSON.stringify(after) });
      yield* row("working");
      const round = (problems: string[]) => files.snapshot.pipe(Effect.flatMap((seen) => ai.ask(text, problems).pipe(Effect.timeoutOrElse({ duration: LIMIT, orElse: () => Effect.fail(new AiError({ why: "時間切れ" })) }), Effect.flatMap((edits) => one.withPermits(1)(tryEdits(edits, seen, (b) => row("working", b, edits)).pipe(Effect.flatMap((before) => row("done", before, edits))))))));
      return yield* round([]).pipe(Effect.catch((e: any) => e.problems ? round(e.problems) : Effect.fail(e)), Effect.as("done" as const), Effect.catchCause((c: any) => c.reasons.some((r: any) => r._tag === "Interrupt") ? Effect.failCause(c) : row("failed").pipe(Effect.as("failed" as const))), Effect.onInterrupt(() => row("stopped")));
    });
    const undo = (id: string) => one.withPermits(1)(Effect.gen(function* () {
      const r = yield* store.get(id); if (r?.state !== "done") return "nothing" as const;
      const before = JSON.parse(r.before!) as Was[], after = new Map((JSON.parse(r.after!) as Edit[]).map((e) => [e.file, e.text]));
      for (const [f, t] of after) if ((yield* files.read(f)) !== t) return "changed" as const;
      for (const b of before) yield* files.write(b.file, b.text);
      yield* store.put({ ...r, state: "undone" }); return "ok" as const;
    }));
    // 開いたとき: 途中で落ちた依頼を元に戻す
    for (const r of yield* store.all) if (r.state === "working") { if (r.before) yield* restore(JSON.parse(r.before), JSON.parse(r.after!)); yield* store.put({ ...r, state: "stopped" }); }
    return { request, undo };
  }));
}
