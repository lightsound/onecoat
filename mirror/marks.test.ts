import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { mark, MARK } from "./marks.mjs";
import { openTags } from "./read.mjs";

const lines = (s: string) => s.split("\n");

test("画面に出る要素にだけ、ファイルと行と文字目の印を足す（部品の名前には足さない）", () => {
  const code = ["export const A = () => (", '  <div class="a">', '    <Button<string> kind="x" />', "    <span>あ</span><b />", "  </div>", ");", ""].join(
    "\n",
  );
  const out = mark(code, "src/ui/A.tsx");
  const got = lines(out?.code ?? "");
  expect(got[1]).toBe(`  <div ${MARK}="src/ui/A.tsx:2:3" class="a">`);
  expect(got[2]).toBe(`    <Button<string> kind="x" />`);
  // 日本語の後ろでも、文字目は文字数で数える
  expect(got[3]).toBe(`    <span ${MARK}="src/ui/A.tsx:4:5">あ</span><b ${MARK}="src/ui/A.tsx:4:19" />`);
});
test("印のほかは、元の文字を1文字も変えない", () => {
  const code = "const x = 1 ;\n\n\nexport const A = () => <p   id='a'>  {x}</p>\n";
  const out = mark(code, "A.tsx")?.code ?? "";
  expect(out.replaceAll(/ data-onecoat-src="[^"]*"/g, "")).toBe(code);
});
test("読めないコードと、要素の無いコードには、何もしない", () => {
  expect(mark("export const A = () => <div", "A.tsx")).toBeNull();
  expect(mark("export const n = 1;\n", "A.tsx")).toBeNull();
});
test("見本アプリの全部の画面のコードで、印を足しても読めて、印を取れば元と同じ", () => {
  const dir = path.join(import.meta.dirname, "..", "samples", "tournament", "src");
  const files = fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".tsx"))
    .map((e) => path.join(e.parentPath, e.name));
  expect(files.length).toBeGreaterThan(5);
  let marked = 0;
  for (const f of files) {
    const code = fs.readFileSync(f, "utf8");
    const dom = (openTags(code, f) ?? []).filter((t) => /^[a-z]/.test(t.tag)).length;
    const out = mark(code, path.relative(dir, f));
    if (dom === 0) {
      expect(out).toBeNull();
      continue;
    }
    const after = out?.code ?? "";
    expect(after.replaceAll(/ data-onecoat-src="[^"]*"/g, "")).toBe(code);
    expect(after.match(/ data-onecoat-src="/g)?.length).toBe(dom);
    expect(openTags(after, f)?.length).toBe(openTags(code, f)?.length);
    marked += dom;
  }
  expect(marked).toBeGreaterThan(20);
});
