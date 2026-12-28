// AIへの頼み方（13番、19番）。「直す」の頼みで、AIに見せる文を組み立て、返事を読む。判断だけで、AIは呼ばない。
import { aroundText, NOTHING, type Around } from "./around";
/** AIに見せる物。名札を付けたコードと、指した行の名札 */
export type Seen = { file: string; view: string; name: string };
/** モデルと、考える量の初めの設定（19番。1つの表にまとめ、いつでも差し替えられるようにする）。retry は、検査で落ちて直させるとき（1段上げる） */
export const SETTINGS = {
  fix: { model: "claude-opus-5-6", effort: "low", retry: "medium" },
} as const;
/** 考える量の段。下から上へ */
const STEPS = ["low", "medium", "high"] as const;
/**
 * この頼みで使う、考える量。again は、検査で落ちて直させるとき。
 * 頼みに「じっくり」とあれば、その1回だけ1段上げる（19番の「モデルの替え方」。「Codexで」は、Codexをつないでから）。
 */
export function effortOf(text: string, again: boolean): string {
  const base = STEPS.indexOf(again ? SETTINGS.fix.retry : SETTINGS.fix.effort);
  return STEPS[Math.min(base + (text.includes("じっくり") ? 1 : 0), STEPS.length - 1)] ?? SETTINGS.fix.effort;
}
/** 指示の版（19番の記録に残す。下の文を変えたら、上げる） */
export const PROMPT_VERSION = "fix-3";
const SYSTEM = `You edit UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4. A person pointed at one place on the screen and asked for a small change.
Rules
- Change only what was asked. Keep everything else exactly as it is.
- Visible text stays in the language it is written in.
- You can edit only the first file, the one whose lines have names. Other files and notes are shown for context.
How the file is shown: each line has a name before "|", made of a word and a number, sometimes with a letter, like Card79, event344 or event347a. The names are not part of the file. Copy them exactly. Where a line starts an element, the name means the whole element, from its opening to its closing tag. Every other name means that one line. Closing-tag lines and empty lines have no name. Reply with these commands only:
FILE <path>                        the file the next commands are for
SET Card79 \`old\` => \`new\`          replace a piece in that line, or in that element's opening tag; the piece must occur once there
PUT Card79                         replace it with the lines that follow, up to a line that is only END. For lines in a row: PUT case353 TO break355
ADD BEFORE Card79                  insert the lines that follow, up to END. Also ADD AFTER, and for elements ADD FIRST (first inside it), ADD LAST (last inside it)
CUT Card79                         delete it. For several in a row: CUT case353 TO break355
MOVE Card79 BEFORE Card53          move it, unchanged. Also AFTER, FIRST, LAST, and MOVE x TO y BEFORE z
WRAP div10 TO div20 IN \`<div class="…">\`  put a new element around these neighbours (or WRAP div10 IN … for one)
UNWRAP Card79                      remove its opening and closing tags, keep what is inside
Choose whichever writes least. Never rewrite code that stays the same. No explanations, no code fences.
If you cannot tell what is wanted, do not edit. Reply with one line instead: ASK <one short question, in the language of the request>
If you cannot edit correctly without seeing another file of this repository, do not guess. Reply with only: NEED <path> (one line per file, at most 3). You will be shown them once and asked again.`;
/** 「直す」の頼みの文。problem は、前の直しが確かめで落ちた理由（直させるとき）。near は、指した部品のまわり（使っている画面、仕様、前の頼み、AIが名指しした物） */
export function fixPrompt(text: string, seen: Seen, problem: string | null, near: Around = NOTHING): { system: string; prompt: string } {
  const again =
    problem === null
      ? ""
      : `\n\nYour previous edit for this request was undone because a check failed:\n${problem}\nThe file is shown as it is now, without that edit. Fix the problem in your new edit.`;
  const more = aroundText(near);
  // 名指しは1回だけ（19番）。見せたあとは、もう名指しさせない
  const last = near.wanted.length === 0 ? "" : "\n\nYou have now been shown the files you asked for. Do not reply with NEED again: edit, or ASK.";
  return {
    system: SYSTEM,
    prompt: `--- ${seen.file}\n${seen.view}\n\n${more === "" ? "" : `${more}\n\n`}The person pointed at ${seen.name}.\nRequest: ${text}${again}${last}`,
  };
}
/** AIの返事を読む。質問なら question、見たいファイルの名指しなら need、そうでなければ命令の文（囲みの印は外す） */
export function readReply(reply: string): { question: string } | { need: string[] } | { commands: string } {
  const lines = reply
    .trim()
    .split("\n")
    .filter((l) => !l.startsWith("```"));
  const asked = lines.find((l) => l.startsWith("ASK "));
  if (asked !== undefined) return { question: asked.slice(4).trim() };
  const need = lines.filter((l) => l.startsWith("NEED ")).map((l) => l.slice(5).trim());
  return need.length > 0 ? { need } : { commands: lines.join("\n") };
}
