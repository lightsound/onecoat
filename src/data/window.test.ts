import { expect, test } from "bun:test";
import { readWindow } from "./window";
test("住所に window=stop とあれば止めるボタンの窓、ほかは全部キャンバスの窓", () => {
  expect(readWindow("?window=stop")).toBe("stop");
  expect(readWindow("")).toBe("desk");
  expect(readWindow("?window=other")).toBe("desk");
  expect(readWindow("?x=1&window=stop")).toBe("stop");
});
