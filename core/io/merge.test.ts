import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diskFiles } from "./disk";
import { Edits } from "./edits";
import { mergeLines } from "./merge";
const base = "one\ntwo\nthree\nfour\nfive\n";
test("離れた行の変更は、両方残る。同じ行の変更は、当てられない", () => {
  const mine = base.replace("two", "TWO");
  const theirs = mine.replace("five", "FIVE");
  // 自分の直し（two → TWO）だけを取り除く。人の変更（five → FIVE）は残る
  expect(mergeLines(theirs, mine, base)).toBe(base.replace("five", "FIVE"));
  expect(mergeLines(mine.replace("TWO", "2"), mine, base)).toBeUndefined();
  expect(mergeLines(mine, mine, base)).toBe(base);
  expect(mergeLines(null, mine, base)).toBeUndefined();
});
test("本物のディスクと本物の突き合わせで: 直す、人が別の行を保存する、戻す。人の保存だけが残る", () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-edits-"));
  const root = join(dir, "repo");
  mkdirSync(join(root, "src"), { recursive: true });
  const file = join(root, "src/Button.tsx");
  writeFileSync(file, base);
  const edits = new Edits(new Database(":memory:"), diskFiles(root, join(dir, "tmp")), mergeLines);
  edits.begin("r1", ["src/Button.tsx"]);
  expect(edits.apply("r1", (_f, cur) => cur?.replace("two", "TWO"))).toBe("done");
  expect(readFileSync(file, "utf8")).toBe(base.replace("two", "TWO"));
  writeFileSync(file, readFileSync(file, "utf8").replace("five", "FIVE"));
  expect(edits.cancel("r1")).toBe("stopped");
  expect(readFileSync(file, "utf8")).toBe(base.replace("five", "FIVE"));
  rmSync(dir, { recursive: true, force: true });
});
