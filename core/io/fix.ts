// 1件の直しを、名札と短い命令（13番）でコードに当てる。書くのは門（edits）だけ。
import { Effect } from "effect";
import { createHash } from "node:crypto";
import { changes, elements } from "../../mirror/read.mjs";
import { apply, parse } from "../rules/commands";
import { logicNote } from "../rules/logic";
import type { Meta } from "../rules/notes";
import { label } from "../rules/tags";
import type { Edits } from "./edits";
import type { Files } from "./gate";
import { mergeLines } from "./merge";
/** AIに見せる物。名札を付けたコードと、指した行の名札 */
export type Shown = { file: string; code: string; view: string; name: string };
/** 指した所のコードを読み、名札を付ける。読めなければ理由 */
function show(files: Files, file: string, line: number): Shown | string {
  const code = files.read(file);
  if (code === null) return `ファイルがない: ${file}`;
  const found = elements(code, file);
  if (found === null) return `コードを読めない: ${file}`;
  const { names, view } = label(code, found);
  const name = names[line - 1];
  return name ? { file, code, view, name } : `その行は指せない: ${file} の ${line} 行目`;
}
/**
 * AIの返事（命令の文）を、見せた時のコードに当て、その変更を、書く瞬間の最新のコードに当て直して書く。
 * 直せなければ why に理由（そのとき、コードは変わっていない）。直したら logic に、処理も変わったときの知らせ（見た目だけなら null。11番の「処理の差」）。
 */
function write(edits: Edits, id: string, shown: Shown, answer: string): { why: string } | { logic: string | null } {
  const parsed = parse(answer);
  if (!parsed.ok) return { why: parsed.why };
  const applied = apply(parsed.commands, { [shown.file]: shown.code }, (file, code) => elements(code, file));
  if (!applied.ok) return { why: applied.why };
  const after = applied.files[shown.file];
  if (after === undefined || after === shown.code) return { why: "何も変わらない命令だった" };
  // 直したあとのコードが読めなくなるなら、書かない
  const moved = changes(shown.code, after, shown.file);
  if (moved === null) return { why: "直すと、コードが読めなくなる" };
  const state = edits.apply(id, (_file, current) => mergeLines(current, shown.code, after));
  if (state === "done") return { logic: logicNote(moved) };
  return { why: state === null ? "もう止められていた" : "直している間に、同じ所が変わっていた" };
}
/** 気づいたことを1つの文にまとめる。無ければ null */
const together = (...notes: readonly (string | null | undefined)[]): string | null => notes.filter((n) => n !== null && n !== undefined).join(" / ") || null;
/** 確かめで見つかった問題。revert なら、戻してAIに直させる物（壊れる、型が合わない、決まり破り）。そうでなければ、戻さずに見せる物（崩れなど）。Q17の答え */
export type Problem = { revert: boolean; why: string };
/** stop があれば、直さずに終わる理由（AIからの質問など。直させ直しはしない）。meta は、記録に残す事（どのAIに、どの設定で、何秒） */
export type Answer = { said: string; screens: readonly string[]; commands: string; stop?: string; meta?: Meta };
export type Outcome = { is: "done"; said: string; screens: readonly string[]; noticed: string | null } | { is: "failed"; why: string };
/** 直しの番号。1回目は頼みの番号そのまま。直させた2回目は、別の番号にする（同じ番号の直しは、1回しか始められないため） */
export const editIds = (id: string): readonly [string, string] => [id, `${id}#2`];
/**
 * 1件の頼みを直す。書いたあとに確かめ、戻すべき問題なら、元に戻して、問題を伝えて1回だけ直させる。それでもだめなら、元のままにする（13番、Q17）。
 * 命令が当てられなかったときも、同じく1回だけ直させる。written は、コードを書けたとき（確かめの前）に呼ぶ。
 */
export const attempt = <E, R>(
  the: {
    edits: Edits;
    files: Files;
    ai: (text: string, shown: Shown, problem: string | null) => Effect.Effect<Answer, E, R>;
    check: (file: string) => Effect.Effect<Problem | null, E, R>;
    written: (answer: Answer) => void;
  },
  id: string,
  text: string,
  at: { readonly file: string; readonly line: number },
): Effect.Effect<Outcome, E, R> =>
  Effect.gen(function* () {
    let problem: string | null = null;
    for (const editId of editIds(id)) {
      // 毎回、最新のコードを読んで見せる
      const shown = show(the.files, at.file, at.line);
      if (typeof shown === "string") return { is: "failed", why: shown };
      if (!the.edits.begin(editId, [shown.file])) return { is: "failed", why: "同じ頼みが、もう動いていた" };
      const answer = yield* the.ai(text, shown, problem);
      if (answer.stop !== undefined) {
        the.edits.cancel(editId);
        return { is: "failed", why: answer.stop };
      }
      // ここから書き終わるまでは待たない（途中で止められない）
      const wrote = write(the.edits, editId, shown, answer.commands);
      if ("why" in wrote) {
        the.edits.cancel(editId);
        problem = wrote.why;
        continue;
      }
      the.written(answer);
      const found = yield* the.check(shown.file);
      if (!found?.revert) return { is: "done", said: answer.said, screens: answer.screens, noticed: together(wrote.logic, found?.why) };
      // 人が同じ所を書き直していて戻せないときは、そのまま残して、問題だけ見せる
      if (the.edits.cancel(editId) === "kept") return { is: "done", said: answer.said, screens: answer.screens, noticed: together(wrote.logic, found.why) };
      problem = found.why;
    }
    return { is: "failed", why: problem ?? "直せなかった" };
  });
/** 中身の指紋。枠が名乗る物（mirror/evidence.mjs の print）と同じ作り方 */
export const printOf = (code: string): string => createHash("sha1").update(code).digest("hex").slice(0, 16);
