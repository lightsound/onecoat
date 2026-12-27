import { expect, test } from "bun:test";
import type { Run } from "../../contract/page";
import { frameUrl, toAsk } from "./rules";
test("同じ記録からは、同じ物を返す（画面が行を作り直さない）", () => {
  const run: Run = { id: "x", asked: "a", state: "done", said: "s", screens: [] };
  expect(toAsk(run)).toBe(toAsk(run));
  expect(toAsk({ ...run })).not.toBe(toAsk(run));
  expect(toAsk(run)).toEqual({ id: "x", asked: "a", state: "done", said: "s", screens: [] });
});
test("枠の住所は、枠ごとに名前が違う。映すアプリが無いとき、名前が住所に使えないときは作らない", () => {
  const m = { port: 5173, secret: "ab12" };
  expect(frameUrl(m, "s0")).toBe("http://s0-ab12.localhost:5173/");
  expect(frameUrl(m, "s1")).not.toBe(frameUrl(m, "s0"));
  expect(frameUrl(null, "s0")).toBeNull();
  expect(frameUrl({ port: 0, secret: "" }, "s0")).toBeNull();
  expect(frameUrl(m, "a.b")).toBeNull();
  expect(frameUrl(m, "A/../x")).toBeNull();
});
