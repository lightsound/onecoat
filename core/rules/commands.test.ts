import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { elements } from "../../mirror/read.mjs";
import { apply, parse } from "./commands";
import { label } from "./tags";
const screen = [
  `import { Card, Photo, Text } from "@ui";`,
  `export default function Room(p: Props) {`,
  `  return (`,
  `    <main class="grid gap-4">`,
  `      <Card`,
  `        tone="plain"`,
  `      >`,
  `        <Text>名前</Text>`,
  `        <Text>場所</Text>`,
  `      </Card>`,
  `      <Photo src={p.photo} />`,
  `      <footer class="flex">`,
  `        <Text>終わり</Text>`,
  `      </footer>`,
  `    </main>`,
  `  );`,
  `}`,
].join("\n");
const read = (file: string, code: string) => (file.endsWith(".tsx") ? elements(code, file) : []);
/** 命令の文を、見本の画面に当てる。当てられたら新しい中身、断られたら理由 */
const run = (text: string, code = screen): string => {
  const parsed = parse(`FILE Room.tsx\n${text}`);
  if (!parsed.ok) return `断った: ${parsed.why}`;
  const done = apply(parsed.commands, { "Room.tsx": code }, read);
  return done.ok ? (done.files["Room.tsx"] ?? "") : `断った: ${done.why}`;
};
const lines = (code: string) => code.split("\n").map((l) => l.trim());
test("全部の行に名札が付く。要素は種類と行の番号、近くに同じ言葉があれば1文字足す。空の行と閉じるタグには付けない", () => {
  const { names, view } = label(screen, elements(screen, "Room.tsx") ?? []);
  expect(names).toEqual([
    "import1",
    "export2",
    "return3",
    "main4",
    "Card5",
    "tone6",
    "line7",
    "Text8",
    "Text9a",
    "",
    "Photo11",
    "footer12",
    "Text13",
    "",
    "",
    "line16",
    "line17a",
  ]);
  expect(view.split("\n")[8]).toBe("Text9a|        <Text>場所</Text>");
});
test("SET: その行（要素なら始まりのタグ）の中の文字を入れ替える", () => {
  expect(lines(run("SET main4 `gap-4` => `gap-8`"))[3]).toBe(`<main class="grid gap-8">`);
  // 始まりのタグが何行かに分かれていても、その中から探す
  expect(lines(run('SET Card5 `tone="plain"` => `tone="strong"`'))[5]).toBe(`tone="strong"`);
  expect(run("SET Text8 `名前` => `部屋の名前`")).toContain("<Text>部屋の名前</Text>");
});
test("SET: 一致が無い、2つある、空の文字は断る", () => {
  expect(run("SET main4 `gap-9` => `gap-8`")).toStartWith("断った: main4 の中で一致が1つではない");
  expect(run("SET main4 `g` => `x`")).toStartWith("断った: main4 の中で一致が1つではない");
  expect(run("SET main4 `` => `x`")).toStartWith("断った");
});
test("CUT: 要素を、中身ごと消す。範囲でも消せる", () => {
  expect(run("CUT Card5")).not.toContain("<Card");
  expect(run("CUT Card5")).toContain("<Photo");
  const cut = run("CUT Text8 TO Text9a");
  expect(cut).not.toContain("名前");
  expect(cut).not.toContain("場所");
  expect(cut).toContain("</Card>");
});
test("PUT: 要素を、書いた行で置き換える", () => {
  const put = lines(run(`PUT Photo11\n      <Photo src={p.photo} ratio="wide" />\nEND`));
  expect(put[10]).toBe(`<Photo src={p.photo} ratio="wide" />`);
  expect(put).toHaveLength(17);
});
test("ADD: 前、後ろ、中の最初、中の最後に足す", () => {
  const add = (where: string, at: string) => lines(run(`ADD ${where} ${at}\n<New />\nEND`));
  expect(add("BEFORE", "Card5")[4]).toBe("<New />");
  expect(add("AFTER", "Card5")[10]).toBe("<New />");
  expect(add("FIRST", "Card5")[7]).toBe("<New />");
  expect(add("LAST", "Card5")[9]).toBe("<New />");
  // 閉じるタグの無い要素の中には、入れられない
  expect(run("ADD FIRST Photo11\n<New />\nEND")).toBe("断った: 中に入れられない: Photo11");
});
test("MOVE: 要素を、変えずに動かす", () => {
  const moved = lines(run("MOVE Photo11 BEFORE Card5"));
  expect(moved[4]).toBe("<Photo src={p.photo} />");
  expect(moved[5]).toBe("<Card");
  expect(moved).toHaveLength(17);
  const into = lines(run("MOVE Text13 LAST Card5"));
  expect(into.slice(7, 11)).toEqual(["<Text>名前</Text>", "<Text>場所</Text>", "<Text>終わり</Text>", "</Card>"]);
  expect(run("MOVE Card5 FIRST Card5")).toStartWith("断った");
});
test("WRAP と UNWRAP: 新しい要素で包む、外側だけを外す", () => {
  const wrapped = lines(run('WRAP Text8 TO Text9a IN `<div class="flex">`'));
  expect(wrapped.slice(7, 11)).toEqual([`<div class="flex">`, "<Text>名前</Text>", "<Text>場所</Text>", "</div>"]);
  const bare = lines(run("UNWRAP footer12"));
  expect(bare).not.toContain("</footer>");
  expect(bare).toContain("<Text>終わり</Text>");
  expect(run("UNWRAP Photo11")).toBe("断った: 外せない: Photo11");
});
test("いくつかの命令を、同じ1つの版にまとめて当てる（前の命令で行がずれても、名札は元のまま指す）", () => {
  const both = lines(run("CUT Card5\nSET footer12 `flex` => `grid`\nADD AFTER Photo11\n<New />\nEND"));
  expect(both).toEqual(
    lines(
      screen
        .replace(/ {6}<Card[\s\S]*?<\/Card>\n/, "")
        .replace("flex", "grid")
        .replace("<Photo src={p.photo} />", "<Photo src={p.photo} />\n<New />"),
    ),
  );
});
test("消す範囲の中を、別の命令が触っていたら、ぶつかったと断る", () => {
  expect(run("CUT Card5\nSET Text8 `名前` => `x`")).toBe("断った: ぶつかる: Card5 と Text8");
});
test("読めない命令、ENDの無い命令、FILEの無い命令は、全部を断る", () => {
  expect(run("SET main4 `gap-4` => `gap-8`\nこんにちは")).toStartWith("断った: 読めない行");
  expect(run("ADD AFTER Card5\n<New />")).toBe("断った: END がない");
  expect(parse("CUT Card5")).toEqual({ ok: false, why: "FILE が先にない" });
});
test("1つでも当てられなければ、どのファイルも変えない", () => {
  const files = { "Room.tsx": screen, "note.md": "a\nb" };
  const parsed = parse("FILE note.md\nSET a1 `a` => `z`\nFILE Room.tsx\nCUT Card99");
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(apply(parsed.commands, files, read)).toEqual({ ok: false, why: "その名札はない: Card99" });
  expect(apply([], files, read)).toEqual({ ok: true, files });
  expect(apply([{ op: "CUT", file: "none.tsx", at: "a1" }], files, read)).toEqual({ ok: false, why: "ファイルがない: none.tsx" });
});
test("画面でないファイルも、行の名札で直せる", () => {
  const parsed = parse("FILE note.md\nSET a1 `a` => `z`\nADD AFTER b2\nc\nEND");
  expect(parsed.ok && apply(parsed.commands, { "note.md": "a\nb" }, read)).toEqual({ ok: true, files: { "note.md": "z\nb\nc" } });
});
test("名札の番号を1から3ずらすと、どの行の名札にもならない（ずれた番号では書き込む前に止まる）", () => {
  const word = fc.constantFrom("  <Card>", "  </Card>", "  <Text>a</Text>", "  const a = 1;", "  return (", "", "  );", "  <Photo />");
  fc.assert(
    fc.property(fc.array(word, { minLength: 1, maxLength: 40 }), (picked) => {
      // 読めないコードでも、名札は行の言葉だけで付く（要素の場所は渡さない）
      const { names } = label(picked.join("\n"), []);
      const all = new Set(names.filter((n) => n !== ""));
      for (const name of all) {
        const m = name.match(/^(.*?)(\d+)([abc]?)$/);
        if (!m) return false;
        for (const d of [-3, -2, -1, 1, 2, 3]) if (all.has(`${m[1]}${Number(m[2]) + d}${m[3]}`)) return false;
      }
      return true;
    }),
  );
});
test("ずれた名札の命令は、断られて何も変わらない", () => {
  const { names } = label(screen, elements(screen, "Room.tsx") ?? []);
  const tagged = names.filter((n) => n !== "");
  expect(tagged.length).toBeGreaterThan(0);
  for (const name of tagged) {
    const m = name.match(/^(.*?)(\d+)([abc]?)$/);
    for (const d of [-3, -2, -1, 1, 2, 3]) expect(run(`CUT ${m?.[1]}${Number(m?.[2]) + d}${m?.[3]}`)).toStartWith("断った: その名札はない");
  }
});
