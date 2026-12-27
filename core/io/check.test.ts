import { expect, test } from "bun:test";
import { Effect } from "effect";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { problemsOf, targetCheck } from "./check";
const root = join(import.meta.dir, "..", "..");
test("確かめの出力から、問題を1件ずつ、ファイルの名前つきで取り出す（行の番号は入れない）", () => {
  const out = `
  x typescript(TS2322): Type 'number' is not assignable to type 'string'.
    ,-[src/ui/parts/Button.tsx:12:7]
 11 |   const a = 1;
    \`----

  x ui-only(no-io): fetch は data/ に置く。
    ,-[src/app/rules.ts:3:1]
    \`----
Found 2 errors and 0 warnings in 35 files (290ms, 4 threads)`;
  expect(problemsOf(out)).toEqual([
    "src/ui/parts/Button.tsx: typescript(TS2322): Type 'number' is not assignable to type 'string'.",
    "src/app/rules.ts: ui-only(no-io): fetch は data/ に置く。",
  ]);
  expect(problemsOf("pass: Found no warnings")).toEqual([]);
  // 色つきで、枠の線が違う形（GitHubが貸すMacで出た形）
  const mac =
    " \u001B[38;2;225;80;80;1m×\u001B[0m \u001B[38;2;225;80;80;1mtypescript(TS2322): Type 'number' is not assignable to type 'string'.\u001B[0m\n" +
    "    ╭─[\u001B[38;2;92;157;255;1msrc/app/rules.ts\u001B[0m:15:14]\n \u001B[2m15\u001B[0m │ export const old: string = 1;\n    ╰────\n";
  expect(problemsOf(mac)).toEqual(["src/app/rules.ts: typescript(TS2322): Type 'number' is not assignable to type 'string'."]);
});
test("見本アプリで: 元からある問題は責めず、直して増えた型の間違いだけを「戻して直させる問題」として言う", async () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-check-"));
  const app = join(dir, "app");
  cpSync(join(root, "samples", "tournament"), app, { recursive: true });
  symlinkSync(join(root, "node_modules"), join(app, "node_modules"));
  const file = join(app, "src", "app", "rules.ts");
  const first = readFileSync(file, "utf8");
  // 元からある問題を1つ作っておく
  writeFileSync(file, `${first}\nexport const old: string = 1;\n`);
  const check = targetCheck(app);
  await Effect.runPromise(check.before);
  expect(check.ready()).toBe(true);
  expect(await Effect.runPromise(check.after())).toBeNull();
  // 直しで、型の間違いが1つ増えた
  writeFileSync(file, `${first}\nexport const old: string = 1;\nexport const added: number = "x";\n`);
  const found = await Effect.runPromise(check.after());
  expect(found?.revert).toBe(true);
  expect(found?.why).toContain("src/app/rules.ts");
  expect(found?.why).toContain("'string' is not assignable to type 'number'");
  expect(found?.why).not.toContain("'number' is not assignable to type 'string'");
  rmSync(dir, { recursive: true, force: true });
}, 60_000);
test("確かめの道具が無いアプリでは、何も言わない（確かめられないだけで、問題とはしない）", async () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-check-"));
  const check = targetCheck(dir);
  await Effect.runPromise(check.before);
  expect(await Effect.runPromise(check.after())).toBeNull();
  rmSync(dir, { recursive: true, force: true });
});
