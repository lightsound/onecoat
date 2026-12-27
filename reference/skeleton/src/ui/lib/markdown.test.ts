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
