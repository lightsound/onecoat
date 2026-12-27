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
