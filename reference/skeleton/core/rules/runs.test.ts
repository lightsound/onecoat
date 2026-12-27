import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { apply, since, type Event, type Runs } from "./runs";
const id = fc.constantFrom("a", "b");
const event: fc.Arbitrary<Event> = fc.oneof(
  fc.record({ is: fc.constant("asked" as const), id, text: fc.string() }),
  fc.record({ is: fc.constant("answered" as const), id, said: fc.string(), screens: fc.array(fc.string(), { maxLength: 2 }) }),
  fc.record({ is: fc.constant("checked" as const), id, ok: fc.boolean() }),
  fc.record({ is: fc.constant("undone" as const), id }),
);
test("戻したあとは、何が届いても戻したまま", () => {
  fc.assert(
    fc.property(fc.array(event, { maxLength: 30 }), (events) => {
      let s: { runs: Runs; v: number } = { runs: new Map(), v: 0 };
      const undone = new Set<string>();
      for (const e of events) {
        s = apply(s.runs, s.v, e);
        for (const { run } of s.runs.values()) if (run.state === "undone") undone.add(run.id);
        for (const u of undone) expect(s.runs.get(u)?.run.state).toBe("undone");
      }
    }),
  );
});
test("変化だけを集めても、全体と同じになる", () => {
  fc.assert(
    fc.property(fc.array(event, { maxLength: 30 }), (events) => {
      let s: { runs: Runs; v: number } = { runs: new Map(), v: 0 };
      const copy = new Map<string, unknown>();
      for (const e of events) {
        const before = s.v;
        s = apply(s.runs, s.v, e);
        for (const r of since(s.runs, before)) copy.set(r.id, r);
      }
      expect([...copy.values()]).toEqual(since(s.runs, 0));
    }),
  );
});
test("同じ頼みごとが2回届いても、1回だけ", () => {
  const ask: Event = { is: "asked", id: "a", text: "x" };
  const one = apply(new Map(), 0, ask);
  expect(apply(one.runs, one.v, ask)).toEqual(one);
});
