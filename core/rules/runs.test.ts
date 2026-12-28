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
type State = { runs: Runs; v: number };
/** 知らせを順に当てる。1つ当てるたびに see を呼ぶ（before は、当てる前の版） */
function replay(events: readonly Event[], see: (s: State, before: number) => void = () => {}): State {
  let s: State = { runs: new Map(), v: 0 };
  for (const e of events) {
    const before = s.v;
    s = apply(s.runs, s.v, e);
    see(s, before);
  }
  return s;
}
const anyEvents = fc.array(event, { maxLength: 30 });
test("戻したあとは、何が届いても戻したまま", () => {
  fc.assert(
    fc.property(anyEvents, (events) => {
      const undone = new Set<string>();
      replay(events, (s) => {
        for (const { run } of s.runs.values()) if (run.state === "undone") undone.add(run.id);
        for (const u of undone) expect(s.runs.get(u)?.run.state).toBe("undone");
      });
    }),
  );
});
test("変化だけを集めても、全体と同じになる", () => {
  fc.assert(
    fc.property(anyEvents, (events) => {
      const copy = new Map<string, unknown>();
      const end = replay(events, (s, before) => {
        for (const r of since(s.runs, before)) copy.set(r.id, r);
      });
      expect([...copy.values()]).toEqual(since(end.runs, 0));
    }),
  );
});
test("同じ頼みごとが2回届いても、1回だけ", () => {
  const ask: Event = { is: "asked", id: "a", text: "x" };
  const one = apply(new Map(), 0, ask);
  expect(apply(one.runs, one.v, ask)).toEqual(one);
});
test("戻せずに残した直しは「直した」のまま、残した印が付く。あとで戻せたら、印は消える", () => {
  let s = replay([
    { is: "asked", id: "a", text: "x" },
    { is: "answered", id: "a", said: "y", screens: [] },
    { is: "checked", id: "a", ok: true },
    { is: "kept", id: "a" },
  ]);
  expect(s.runs.get("a")?.run).toMatchObject({ state: "done", kept: true });
  // 同じ知らせが2回来ても、変わらない
  expect(apply(s.runs, s.v, { is: "kept", id: "a" }).v).toBe(s.v);
  s = apply(s.runs, s.v, { is: "undone", id: "a" });
  expect(s.runs.get("a")?.run).toEqual({ id: "a", asked: "x", state: "undone", said: "y", screens: [] });
});
test("通ったが見た目を確かめられなかった頼みは、直したことにして、確かめられなかったと覚える。だめだった頼みには付けない", () => {
  const go = (ok: boolean) =>
    replay([
      { is: "asked", id: "a", text: "x" },
      { is: "answered", id: "a", said: "y", screens: [] },
      { is: "checked", id: "a", ok, unlooked: true },
    ]);
  expect(go(true).runs.get("a")?.run).toMatchObject({ state: "done", unlooked: true });
  expect(go(false).runs.get("a")?.run.unlooked).toBeUndefined();
});
