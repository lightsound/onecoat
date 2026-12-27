import { expect, test } from "bun:test";
import type { Run } from "../../contract/page";
import { toAsk } from "./rules";
test("同じ記録からは、同じ物を返す（画面が行を作り直さない）", () => {
  const run: Run = { id: "x", asked: "a", state: "done", said: "s", screens: [] };
  expect(toAsk(run)).toBe(toAsk(run));
  expect(toAsk({ ...run })).not.toBe(toAsk(run));
  expect(toAsk(run)).toEqual({ id: "x", asked: "a", state: "done", said: "s", screens: [] });
});
