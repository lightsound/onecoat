import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readAround } from "./around";
test("相手のリポジトリの src から、指した部品を使っている画面と、その仕様の文を読む。node_modules は読まない", () => {
  const root = mkdtempSync(join(tmpdir(), "onecoat-around-"));
  for (const dir of ["src/parts", "src/screens/Home", "src/node_modules/x"]) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "src/parts/Card.tsx"), "export const Card = () => <div />;");
  writeFileSync(join(root, "src/screens/Home/Home.tsx"), 'import { Card } from "../../parts/Card";');
  writeFileSync(join(root, "src/screens/Home/Home.md"), "- カードが出る");
  writeFileSync(join(root, "src/node_modules/x/index.ts"), 'import "../../parts/Card";');
  const got = readAround(root, "src/parts/Card.tsx", [{ asked: "前の頼み", result: "done" }]);
  expect(got.users).toEqual(["src/screens/Home/Home.tsx"]);
  expect(got.spec?.text).toBe("- カードが出る");
  expect(got.recent).toHaveLength(1);
});
test("src が無いリポジトリでは、何も見せずに進む（前の頼みだけ残す）", () => {
  const got = readAround(mkdtempSync(join(tmpdir(), "onecoat-around-")), "src/a.tsx", [{ asked: "前の頼み", result: "done" }]);
  expect(got).toEqual({ users: [], screen: null, spec: null, recent: [{ asked: "前の頼み", result: "done" }] });
});
