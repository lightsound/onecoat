// 1件の直しを、名札と短い命令（13番）でコードに当てる。書くのは門（edits）だけ。
import { elements } from "../../mirror/read.mjs";
import { apply, parse } from "../rules/commands";
import { label } from "../rules/tags";
import type { Edits } from "./edits";
import type { Files } from "./gate";
import { mergeLines } from "./merge";
/** AIに見せる物。名札を付けたコードと、指した行の名札 */
export type Shown = { file: string; code: string; view: string; name: string };
/** 指した所のコードを読み、名札を付ける。読めなければ理由 */
export function show(files: Files, file: string, line: number): Shown | string {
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
 * 直したら null、直せなければ理由（そのとき、コードは変わっていない）。
 */
export function write(edits: Edits, id: string, shown: Shown, answer: string): string | null {
  const parsed = parse(answer);
  if (!parsed.ok) return parsed.why;
  const applied = apply(parsed.commands, { [shown.file]: shown.code }, (file, code) => elements(code, file));
  if (!applied.ok) return applied.why;
  const after = applied.files[shown.file];
  if (after === undefined || after === shown.code) return "何も変わらない命令だった";
  // 直したあとのコードが読めなくなるなら、書かない
  if (elements(after, shown.file) === null) return "直すと、コードが読めなくなる";
  const state = edits.apply(id, (_file, current) => mergeLines(current, shown.code, after));
  return state === "done" ? null : state === null ? "もう止められていた" : "直している間に、同じ所が変わっていた";
}
