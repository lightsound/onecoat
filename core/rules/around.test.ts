import { expect, test } from "bun:test";
import { around, aroundText, NOTHING, usersOf, wantable } from "./around";
const codes = new Map([
  ["src/ui/parts/Card.tsx", "export function Card() { return <div /> }"],
  ["src/ui/screens/Home/Home.tsx", 'import { Card } from "../../parts/Card";\nexport default () => <Card />;'],
  ["src/ui/parts/List.tsx", "import { Card } from './Card';\nexport const List = () => <Card />;"],
  ["src/ui/parts/Lazy.tsx", 'const C = () => import("./Card.tsx");'],
  ["src/ui/parts/Other.tsx", 'import { x } from "./Cards";\nimport y from "card";'],
  ["src/data/index.ts", "export const a = 1;"],
  ["src/app/use.ts", 'import { a } from "../data";'],
]);
test("部品を使っているファイルを数える。似た名前や、外の部品は数えない", () => {
  expect(usersOf("src/ui/parts/Card.tsx", codes)).toEqual(["src/ui/parts/Lazy.tsx", "src/ui/parts/List.tsx", "src/ui/screens/Home/Home.tsx"]);
  expect(usersOf("src/data/index.ts", codes)).toEqual(["src/app/use.ts"]);
  expect(usersOf("src/ui/parts/Other.tsx", codes)).toEqual([]);
});
test("見せるのは、画面らしいファイルを1つと、その隣の仕様の文。指した部品の隣に仕様があれば、そちら", () => {
  const specs = new Map([["src/ui/screens/Home/Home.md", "- カードが出る"]]);
  const got = around("src/ui/parts/Card.tsx", codes, specs, []);
  expect(got.screen?.file).toBe("src/ui/screens/Home/Home.tsx");
  expect(got.spec).toEqual({ file: "src/ui/screens/Home/Home.md", text: "- カードが出る" });
  const own = around("src/ui/parts/Card.tsx", codes, new Map([...specs, ["src/ui/parts/Card.md", "- 角は丸い"]]), []);
  expect(own.spec?.file).toBe("src/ui/parts/Card.md");
  // どこからも使われていないファイル
  expect(around("src/ui/screens/Home/Home.tsx", codes, new Map(), [])).toEqual(NOTHING);
});
test("長いコードと仕様は、初めのほうだけ見せる", () => {
  const long = new Map([...codes, ["src/ui/screens/Home/Home.tsx", `import "../../parts/Card";\n${"x\n".repeat(1000)}`]]);
  const got = around("src/ui/parts/Card.tsx", long, new Map([["src/ui/parts/Card.md", "- a\n".repeat(500)]]), []);
  expect(got.screen?.code.split("\n")).toHaveLength(300);
  expect(got.spec?.text.split("\n")).toHaveLength(60);
});
test("AIに見せる文には、使われている数、画面のコード、仕様、前の頼みが入る。何も無ければ空", () => {
  const got = around("src/ui/parts/Card.tsx", codes, new Map([["src/ui/parts/Card.md", "- 角は丸い"]]), [{ asked: "角を丸く", result: "undone" }]);
  const text = aroundText(got);
  expect(text).toContain("used in 3 other file(s)");
  expect(text).toContain("--- src/ui/screens/Home/Home.tsx (uses the file above");
  expect(text).toContain("- 角は丸い");
  expect(text).toContain("- 角を丸く (undone)");
  expect(aroundText(NOTHING)).toBe("");
});
test("名指しできるのは、リポジトリの中の、コードや文のファイルだけ。3つまで", () => {
  expect(
    wantable(["src/a.tsx", " src/a.tsx ", "/etc/passwd", "../x.ts", ".env", "src/.secret/a.ts", "node_modules/x/index.js", "a.png", "b.css", "c.md", "d.json"]),
  ).toEqual(["src/a.tsx", "b.css", "c.md"]);
});
