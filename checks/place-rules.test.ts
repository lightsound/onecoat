// 箱の間の決まり（place-rules.mjs の box）を、にせの読み込みを1つずつ見せて確かめる。
// 決まりは、ファイルの場所（このリポジトリの中のどの箱か）で変わるので、本物の場所の名前を渡す。
import { expect, test } from "bun:test";
import path from "node:path";
import place from "./place-rules.mjs";

const root = path.join(import.meta.dir, "..");
type Kind = "import" | "import type" | "export" | "export type" | "export *";
/** 読み込みの書き方ごとの、検査に見せるにせの形 */
const shape: Record<Kind, { visit: "ImportDeclaration" | "ExportNamedDeclaration" | "ExportAllDeclaration"; node: object }> = {
  import: { visit: "ImportDeclaration", node: { importKind: "value", specifiers: [] } },
  "import type": { visit: "ImportDeclaration", node: { importKind: "type", specifiers: [] } },
  export: { visit: "ExportNamedDeclaration", node: { exportKind: "value" } },
  "export type": { visit: "ExportNamedDeclaration", node: { exportKind: "type" } },
  "export *": { visit: "ExportAllDeclaration", node: { exportKind: "value" } },
};
/** file に、from からの読み込みが1つあるとき、box が言う文 */
const said = (file: string, from: string, kind: Kind = "import"): string[] => {
  const out: string[] = [];
  const visit = place.rules.box.create({ filename: path.join(root, file), report: (r: { message: string }) => out.push(r.message) });
  visit[shape[kind].visit]?.({ ...shape[kind].node, source: { value: from } });
  return out;
};
const cases: { title: string; file: string; from: string; kind?: Kind; stops?: string }[] = [
  // 外の部品
  { title: "contract は effect を使える", file: "contract/page.ts", from: "effect" },
  { title: "contract は、ほかの部品を使えない", file: "contract/page.ts", from: "node:fs", stops: "外の部品 node:fs を使わない" },
  { title: "core/rules は、外の部品を使えない", file: "core/rules/runs.ts", from: "effect", stops: "外の部品 effect を使わない" },
  { title: "core/io は node: を使える", file: "core/io/disk.ts", from: "node:fs" },
  { title: "core/io は @effect/ を使える", file: "core/io/disk.ts", from: "@effect/platform-bun" },
  { title: "core/io は、許していない部品を使えない", file: "core/io/disk.ts", from: "lodash", stops: "外の部品 lodash を使わない" },
  { title: "stage は、外の部品を使えない", file: "stage/plan.ts", from: "solid-js", stops: "外の部品 solid-js を使わない" },
  { title: "src/data は mygo-runtime を使える", file: "src/data/link.ts", from: "mygo-runtime" },
  { title: "src/data は effect を使えない", file: "src/data/link.ts", from: "effect", stops: "src/data では effect を使わない" },
  { title: "src/app は mygo-runtime を使えない", file: "src/app/rules.ts", from: "mygo-runtime", stops: "src/app では mygo-runtime を使わない" },
  { title: "src/app は @tool を使えない", file: "src/app/rules.ts", from: "@tool/stage/plan", stops: "src/app では @tool/stage/plan を使わない" },
  { title: "src/app は、画面の部品を使える（細かい決まりは ui-rules）", file: "src/app/rules.ts", from: "solid-js" },
  // 箱の間
  { title: "同じ箱の中", file: "core/io/fix.ts", from: "./gate" },
  { title: "core/io は core/rules を読める", file: "core/io/fix.ts", from: "../rules/commands" },
  { title: "core/rules は core/io を読めない", file: "core/rules/runs.ts", from: "../io/gate", stops: "core/rules から core/io は読み込めない" },
  { title: "core/rules は contract の型だけ読める", file: "core/rules/runs.ts", from: "../../contract/page", kind: "import type" },
  { title: "core/rules は contract の値を読めない", file: "core/rules/runs.ts", from: "../../contract/page", stops: "型だけ読める" },
  { title: "型だけの出し直しは通る", file: "core/rules/runs.ts", from: "../../contract/page", kind: "export type" },
  { title: "値の出し直しは止まる", file: "core/rules/runs.ts", from: "../../contract/page", kind: "export", stops: "型だけ読める" },
  { title: "全部の出し直しは止まる", file: "core/rules/runs.ts", from: "../../contract/page", kind: "export *", stops: "型だけ読める" },
  { title: "core/main は contract の値を読める", file: "core/main.ts", from: "../contract/page" },
  { title: "core/main は core/io を読める", file: "core/main.ts", from: "./io/fix" },
  { title: "core/main は src を読めない", file: "core/main.ts", from: "../src/data/link", stops: "core/ から src/data は読み込めない" },
  { title: "名前を書いて許したファイル（コードを読む道具）", file: "core/io/fix.ts", from: "../../mirror/read.mjs" },
  {
    title: "許していない、箱の外のファイル",
    file: "core/io/fix.ts",
    from: "../../mirror/host.mjs",
    stops: "core/io から ../../mirror/host.mjs は読み込めない",
  },
  { title: "contract は core を読めない", file: "contract/page.ts", from: "../core/rules/runs", stops: "contract から core/rules は読み込めない" },
  { title: "stage は contract を読めない", file: "stage/plan.ts", from: "../contract/page", stops: "stage から contract は読み込めない" },
  { title: "src の中どうし（細かい決まりは ui-rules）", file: "src/app/rules.ts", from: "../data/link" },
  { title: "src/data は contract の型だけ読める", file: "src/data/link.ts", from: "../../contract/page", kind: "import type" },
  { title: "src/data は contract の値を読めない", file: "src/data/link.ts", from: "../../contract/page", stops: "型だけ読める" },
  { title: "src/app は core を読めない", file: "src/app/rules.ts", from: "../../core/rules/runs", stops: "src/app から core/rules は読み込めない" },
  { title: "src から、箱でない場所（細かい決まりは ui-rules）", file: "src/app/rules.ts", from: "../../checks/tasks" },
  // 見ない所
  { title: "箱の外のファイルは見ない", file: "checks/tasks.ts", from: "../core/main" },
  { title: "テストは見ない", file: "core/rules/runs.test.ts", from: "../io/gate" },
];
for (const c of cases)
  test(`place/box: ${c.stops ? "止まる" : "通る"} — ${c.title}`, () => {
    const out = said(c.file, c.from, c.kind);
    expect(out).toHaveLength(c.stops ? 1 : 0);
    if (c.stops) expect(out[0]).toContain(c.stops);
  });
test("型だけの名前を並べた読み込みは、型の読み込みとして通る", () => {
  const out: string[] = [];
  const visit = place.rules.box.create({ filename: path.join(root, "core/rules/runs.ts"), report: (r: { message: string }) => out.push(r.message) });
  visit.ImportDeclaration?.({ source: { value: "../../contract/page" }, importKind: "value", specifiers: [{ importKind: "type" }, { importKind: "type" }] });
  expect(out).toEqual([]);
  visit.ImportDeclaration?.({ source: { value: "../../contract/page" }, importKind: "value", specifiers: [{ importKind: "type" }, { importKind: "value" }] });
  expect(out).toHaveLength(1);
});
test("あとから読み込む形は、箱の中ではいつも止まる", () => {
  const out: string[] = [];
  place.rules.box.create({ filename: path.join(root, "core/io/fix.ts"), report: (r: { message: string }) => out.push(r.message) }).ImportExpression?.({});
  expect(out).toEqual(["箱の外を、あとから読み込まない。"]);
});
