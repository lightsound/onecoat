import { expect, test } from "bun:test";
import type { Run } from "../../contract/page";
import { Copy } from "./copy";
const run = (id: string, state: Run["state"]): Run => ({ id, asked: "a", state, said: "", screens: [] });
test("「変わりなし」の返事では、画面に知らせない", () => {
  let told = 0;
  const copy = new Copy(
    () => {},
    () => {
      told++;
    },
  );
  copy.hear({ t: "rows", from: 0, to: 1, runs: [run("x", "done")] });
  expect(told).toBe(1);
  for (let i = 0; i < 5; i++) copy.hear({ t: "rows", from: 1, to: 1, runs: [] });
  expect(told).toBe(1);
});
test("1つが変わっても、変わっていない記録は同じ物のまま", () => {
  let last: Run[] = [];
  const copy = new Copy(
    () => {},
    (all) => {
      last = all;
    },
  );
  copy.hear({ t: "rows", from: 0, to: 2, runs: [run("x", "done"), run("y", "thinking")] });
  const before = last.find((r) => r.id === "x");
  copy.hear({ t: "rows", from: 2, to: 3, runs: [run("y", "done")] });
  expect(last.find((r) => r.id === "x")).toBe(before);
  expect(last.find((r) => r.id === "y")?.state).toBe("done");
});
