import { expect, test } from "bun:test";
import { NOTHING } from "./around";
import { effortOf, fixPrompt, readReply } from "./ask";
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
test("見たいファイルの名指しは、道の並びとして読む", () => {
  expect(readReply("NEED src/theme.css\nNEED src/parts/Button.tsx")).toEqual({ need: ["src/theme.css", "src/parts/Button.tsx"] });
});
test("名指しされた物を見せたあとの頼みの文には、その中身と、もう名指しできないことが入る", () => {
  const first = fixPrompt("角を丸く", seen, null);
  expect(first.prompt).not.toContain("NEED again");
  const wanted = [
    { file: "src/theme.css", code: ":root { --radius: 4px; }" },
    { file: ".env", code: null },
  ];
  const second = fixPrompt("角を丸く", seen, null, { ...NOTHING, wanted }).prompt;
  expect(second).toContain("--- src/theme.css (you asked for it; for context only, do not edit it)\n:root { --radius: 4px; }");
  expect(second).toContain("--- .env (you asked for it, but it cannot be shown)");
  expect(second).toContain("Do not reply with NEED again");
});
test("考える量は、ふだんは低。直させるときは1段上。「じっくり」と頼めば、その1回だけ、もう1段上（いちばん上で止まる）", () => {
  expect(effortOf("角を丸く", false)).toBe("low");
  expect(effortOf("角を丸く", true)).toBe("medium");
  expect(effortOf("じっくり考えて、角を丸く", false)).toBe("medium");
  expect(effortOf("じっくり考えて、角を丸く", true)).toBe("high");
});
