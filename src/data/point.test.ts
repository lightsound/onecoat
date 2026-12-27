import { expect, test } from "bun:test";
import { readMark } from "./point";
test("枠が答えた印から、ファイルと行を読む。形が違えば、指していないことにする", () => {
  expect(readMark("src/Card.tsx:8:7")).toEqual({ file: "src/Card.tsx", line: 8 });
  expect(readMark("src/Card.tsx")).toBeNull();
  expect(readMark("src/Card.tsx:x:1")).toBeNull();
  expect(readMark(null)).toBeNull();
  expect(readMark({ file: "a" })).toBeNull();
});
