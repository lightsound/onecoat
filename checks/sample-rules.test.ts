// 見本アプリの検査が、ツールの検査と食い違っていないかを見る（違ってよい所は checks/sample-rules.ts の DIFFERENCES だけ）。
import { expect, test } from "bun:test";
import fs from "node:fs";
import { DIFFERENCES, SAMPLE, sampleRules } from "./sample-rules.ts";

test("見本アプリの検査は、ツールの検査の写しのまま（食い違ったら bun checks/sample-rules.ts で作り直す）", () => {
  expect(fs.readFileSync(SAMPLE, "utf8")).toBe(sampleRules());
});
test("違いの元の文が無くなったら、作れないと言う", () => {
  expect(() => sampleRules("export default {};\n")).toThrow("見本アプリの検査を作れない");
});
test("写しには、ツールだけの許しが入っていない", () => {
  const made = sampleRules();
  expect(made).not.toContain("queueMicrotask");
  expect(made).not.toContain("frameFile");
  expect(DIFFERENCES.every((d) => d.why.length > 0)).toBe(true);
});
