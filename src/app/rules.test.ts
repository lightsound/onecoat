import { expect, test } from "bun:test";
import type { Run } from "../../contract/page";
import { frameUrl, otherPaths, running, toAsk, toCells } from "./rules";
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
test("枠の住所には、画面の道を付ける。よその住所になる書き方は作らない", () => {
  const m = { port: 5173, secret: "ab12" };
  expect(frameUrl(m, "s0", "/s/winter")).toBe("http://s0-ab12.localhost:5173/s/winter");
  expect(frameUrl(m, "s0", "//evil.example/x")).toBeNull();
  expect(frameUrl(m, "s0", "s/winter")).toBeNull();
});
test("映すアプリがあれば道ごとに1枚、無ければ見本を40枚並べる", () => {
  expect(toCells(["/a", "/b"])).toEqual([
    { id: "s0", x: 0, y: 0, path: "/a" },
    { id: "s1", x: 1400, y: 0, path: "/b" },
  ]);
  expect(toCells(null)).toHaveLength(40);
  expect(toCells([])).toHaveLength(40);
  expect(toCells(Array.from({ length: 9 }, () => "/"))[8]).toEqual({ id: "s8", x: 0, y: 1000, path: "/" });
});
test("動いている仕事は、考え中と確認中だけ", () => {
  const run = (id: string, state: Run["state"]): Run => ({ id, asked: "a", state, said: "", screens: [] });
  expect(running([run("a", "thinking"), run("b", "done"), run("c", "checking"), run("d", "undone"), run("e", "failed")])).toEqual(["a", "c"]);
  expect(running([])).toEqual([]);
});
test("ほかの画面の道は、指した画面を除き、同じ道を1つにして、8つまで", () => {
  expect(otherPaths([{ path: "/a" }, { path: "/b" }, { path: "/b" }, { path: "/c" }], "/b")).toEqual(["/a", "/c"]);
  expect(
    otherPaths(
      Array.from({ length: 20 }, (_, i) => ({ path: `/${i}` })),
      "/0",
    ),
  ).toHaveLength(8);
});
