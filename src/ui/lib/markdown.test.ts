import { expect, test } from "bun:test";
import { blocks } from "./markdown";
test("AIの文に混ざった危ない物は、文字になる", () => {
  const s = JSON.stringify(blocks("<img src=x onerror=alert(1)>\n\n[押す](javascript:alert(1)) と [外](https://example.com)"));
  expect(s).not.toContain('"href":"javascript');
  expect(s).toContain('"href":"https://example.com"');
  expect(blocks("<img src=x>")).toEqual([{ is: "p", parts: [{ is: "text", text: "<img src=x>" }] }]);
});
test("書いている途中で切れても、記号のまま見せない", () => {
  const show = (s: string) => JSON.stringify(blocks(s, true));
  expect(show("余白を**8p")).toContain('{"is":"strong","text":"8p"}');
  expect(show("詳しくは[説明](https://exa")).toContain("詳しくは説明");
  expect(show("詳しくは[説明](https://exa")).not.toContain("](");
});
test("日本語のかっこの外に字が続いても、太字になる", () => {
  for (const s of ["**「角丸」**を直しました", "**色（濃い）**と余白", "これは**「保存」**です", "**`Button.tsx`**を直す"])
    expect(JSON.stringify(blocks(s))).toContain("strong");
});
test("1文字ずつ届いても、太字の印（**）は一度も見えず、閉じた太字のあとに印が足されない", () => {
  const texts = (s: string) => JSON.stringify(blocks(s, true));
  for (const whole of [
    "これは**「角」**を丸くしました",
    "**色（濃い）**と**余白**を直す",
    "余白を**8px**に。`a ** b` はそのまま",
    "- **「保存」**を押す\n- 次に**「戻す」**",
  ]) {
    for (let n = 1; n <= whole.length; n++) {
      const part = whole.slice(0, n);
      const outside = texts(part).replace(/\{"is":"code","text":"[^"]*"\}/g, "");
      expect(outside, part).not.toContain("**");
    }
    expect(blocks(whole, true), whole).toEqual(blocks(whole));
  }
  // 閉じる印の1つ目だけが届いた所でも、太字の中に * を見せない
  expect(texts("これは**「角」*")).toContain('{"is":"strong","text":"「角」"}');
  expect(texts("これは**「角」")).toContain('{"is":"strong","text":"「角」"}');
  expect(texts("これは**「角」**を")).toBe(JSON.stringify(blocks("これは**「角」**を")));
});
test("コードの中の ** は、書いている途中でも太字にしない", () => {
  expect(blocks("`a **b", true)).toEqual([{ is: "p", parts: [{ is: "code", text: "a **b" }] }]);
  expect(JSON.stringify(blocks("```\n**x", true))).not.toContain("strong");
});
