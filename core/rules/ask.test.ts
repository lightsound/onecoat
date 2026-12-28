import { expect, test } from "bun:test";
import { fixPrompt, readReply } from "./ask";
import { parse } from "./commands";
const seen = { file: "src/Card.tsx", view: 'button8|      <button class="rounded-sm">入る</button>', name: "button8" };
test("頼みの文には、名札つきのコード、指した名札、頼みが入る。直させるときは、落ちた理由も入る", () => {
  const first = fixPrompt("角を丸く", seen, null);
  expect(first.prompt).toContain("--- src/Card.tsx\nbutton8|");
  expect(first.prompt).toContain("pointed at button8");
  expect(first.prompt).toContain("Request: 角を丸く");
  expect(first.prompt).not.toContain("undone");
  expect(fixPrompt("角を丸く", seen, "型が合わない").prompt).toContain("型が合わない");
  // 命令の書き方は、いつも同じ文で渡す
  expect(first.system).toBe(fixPrompt("別の頼み", seen, "x").system);
});
test("返事は、質問なら質問として、そうでなければ命令として読む。囲みの印は外す", () => {
  expect(readReply("ASK どのボタンですか？")).toEqual({ question: "どのボタンですか？" });
  const read = readReply("```\nFILE src/Card.tsx\nSET button8 `rounded-sm` => `rounded-lg`\n```\n");
  expect(read).toEqual({ commands: "FILE src/Card.tsx\nSET button8 `rounded-sm` => `rounded-lg`" });
  expect("commands" in read && parse(read.commands).ok).toBe(true);
});
