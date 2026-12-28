// 画面と本体が話す言葉。正本はここだけ。画面は型だけを読む（import type）
import { Schema as S } from "effect";
const RunState = S.Literals(["thinking", "checking", "done", "undone", "failed"]);
const Run = S.Struct({
  id: S.String,
  asked: S.String,
  state: RunState,
  said: S.String,
  screens: S.Array(S.String),
  // 「戻す」を頼まれたが、人が同じ所を書き直していて、戻さずに残した
  kept: S.optional(S.Boolean),
  // 直したが、見た目の確かめができなかった（確かめ用の窓が答えない、など）
  unlooked: S.optional(S.Boolean),
});
export const Up = S.Union([
  S.Struct({ t: S.Literal("have"), v: S.Int }),
  // at は、指した所（映したアプリの中のファイルと行。path は、その画面の道。others は、並んでいるほかの画面の道）。無ければ、どこも指していない
  S.Struct({
    t: S.Literal("ask"),
    id: S.String,
    text: S.String,
    at: S.optional(S.Struct({ file: S.String, line: S.Int, path: S.optional(S.String), others: S.optional(S.Array(S.String)) })),
  }),
  // 確かめ用の窓（人には見せない別の窓）が名乗る。本体は、直した画面をここで開いて調べてもらう（11番）
  S.Struct({ t: S.Literal("checker") }),
  // cannot は、調べられなかったときの理由（枠が動き出さない、など）。そのとき bad は空。files は、その画面が使っているファイル
  S.Struct({
    t: S.Literal("looked"),
    n: S.Int,
    bad: S.Array(S.Struct({ revert: S.Boolean, why: S.String })),
    cannot: S.optional(S.String),
    files: S.optional(S.Array(S.String)),
  }),
  S.Struct({ t: S.Literal("undo"), id: S.String }),
  // 作業机（キャンバスのある画面）が名乗る。本体は、書いたコードが枠に映ったかを、ここに聞く（15番）
  S.Struct({ t: S.Literal("desk") }),
  // 本体が知らせた指紋（code）への答え。出している枠 of 枚のうち、ok 枚が、そのコードで動いている（そのファイルを使っていない枠も ok に数える）
  S.Struct({ t: S.Literal("shown"), file: S.String, print: S.String, of: S.Int, ok: S.Int }),
]);
export const Down = S.Union([
  S.Struct({ t: S.Literal("rows"), from: S.Int, to: S.Int, runs: S.Array(Run) }),
  S.Struct({ t: S.Literal("live"), id: S.String, text: S.String }),
  // ツールが書いたファイルの、今の中身の指紋。古いコードのままの枠を見つけるために、画面へ知らせる（記録には残さない）
  S.Struct({ t: S.Literal("code"), file: S.String, print: S.String }),
  // 確かめ用の窓へ: この道の画面を開いて、見た目を調べて。want があれば、そのファイルがその指紋のコードで動き出してから調べる（直す前のコードを調べないため）
  S.Struct({ t: S.Literal("look"), n: S.Int, path: S.String, want: S.optional(S.Struct({ file: S.String, print: S.String })) }),
]);
export type Run = typeof Run.Type;
export type Up = typeof Up.Type;
export type Down = typeof Down.Type;
