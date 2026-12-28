import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { Effect } from "effect";
import type { Run } from "../../contract/page";
import * as Store from "./store";
const run: Run = { id: "x", asked: "a", state: "done", said: "", screens: [] };
const use = <A>(file: string, f: (s: Store.Store["Service"]) => A) =>
  Effect.runPromise(
    Effect.gen(function* () {
      return f(yield* Store.Store);
    }).pipe(Effect.provide(Store.layer(file)), Effect.scoped),
  );
test("書けたら null を返し、次に開いたとき読める", async () => {
  const file = `${mkdtempSync(`${tmpdir()}/store`)}/a.db`;
  expect(await use(file, (s) => s.save(1, run))).toBeNull();
  const back = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* (yield* Store.Store).load;
    }).pipe(Effect.provide(Store.layer(file)), Effect.scoped),
  );
  expect(back.get("x")).toEqual({ v: 1, run });
});
test("ほかの所が記録をつかんでいて書けないとき、理由を返す（黙って捨てない）", async () => {
  const file = `${mkdtempSync(`${tmpdir()}/store`)}/a.db`;
  await use(file, (s) => s.save(1, run));
  const other = new Database(file);
  other.run("begin immediate");
  const why = await use(file, (s) => s.save(2, { ...run, state: "undone" }));
  other.run("rollback");
  other.close();
  expect(why).toContain("locked");
});
test("直しの記録は、足した順に残り、次に開いても読める", async () => {
  const file = `${mkdtempSync(`${tmpdir()}/store`)}/a.db`;
  await use(file, (s) => {
    s.note("a", "2026-12-28T01:00:00Z", { is: "end", result: "done", seconds: 1.5 });
    s.note("a", "2026-12-28T01:00:03Z", { is: "undo", result: "undone" });
  });
  await use(file, (s) => s.note("b", "2026-12-28T01:01:00Z", { is: "end", result: "failed", seconds: 0.2, why: "当てられない" }));
  expect(Store.readNotes(file)).toEqual([
    { at: "2026-12-28T01:00:00Z", id: "a", note: { is: "end", result: "done", seconds: 1.5 } },
    { at: "2026-12-28T01:00:03Z", id: "a", note: { is: "undo", result: "undone" } },
    { at: "2026-12-28T01:01:00Z", id: "b", note: { is: "end", result: "failed", seconds: 0.2, why: "当てられない" } },
  ]);
});
test("あるファイルを見せて頼んだ頼みを、新しい順に、決めた数まで返す", async () => {
  const file = `${mkdtempSync(`${tmpdir()}/store`)}/a.db`;
  const ai = (shown: string[]) =>
    ({ is: "ai", attempt: 1, kind: "fix", shown, ai: "stand-in", model: "-", effort: "-", prompt: "-", seconds: 0, usage: null }) as const;
  const got = await use(file, (s) => {
    s.note("a", "t1", ai(["src/Card.tsx"]));
    s.note("b", "t2", ai(["src/Other.tsx"]));
    s.note("c", "t3", ai(["src/Card.tsx", "src/Home.tsx"]));
    s.note("c", "t4", ai(["src/Card.tsx"]));
    s.note("d", "t5", ai(["src/Card.tsx"]));
    s.note("d", "t6", { is: "end", result: "done", seconds: 1 });
    return [s.askedAt("src/Card.tsx", 2), s.askedAt("src/Home.tsx", 5), s.askedAt("src/None.tsx", 5)];
  });
  expect(got).toEqual([["d", "c"], ["c"], []]);
});
