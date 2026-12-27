// 画面と本体が話す言葉。正本はここだけ。画面は型だけを読む（import type）
import { Schema as S } from "effect";
export const RunState = S.Literals(["thinking", "checking", "done", "undone", "failed"]);
export const Run = S.Struct({
  id: S.String,
  asked: S.String,
  state: RunState,
  said: S.String,
  screens: S.Array(S.String),
  // 「戻す」を頼まれたが、人が同じ所を書き直していて、戻さずに残した
  kept: S.optional(S.Boolean),
});
export const Up = S.Union([
  S.Struct({ t: S.Literal("have"), v: S.Int }),
  // at は、指した所（映したアプリの中のファイルと行）。無ければ、どこも指していない
  S.Struct({ t: S.Literal("ask"), id: S.String, text: S.String, at: S.optional(S.Struct({ file: S.String, line: S.Int })) }),
  S.Struct({ t: S.Literal("undo"), id: S.String }),
]);
export const Down = S.Union([
  S.Struct({ t: S.Literal("rows"), from: S.Int, to: S.Int, runs: S.Array(Run) }),
  S.Struct({ t: S.Literal("live"), id: S.String, text: S.String }),
  // ツールが書いたファイルの、今の中身の指紋。古いコードのままの枠を見つけるために、画面へ知らせる（記録には残さない）
  S.Struct({ t: S.Literal("code"), file: S.String, print: S.String }),
]);
export type Run = typeof Run.Type;
export type RunState = typeof RunState.Type;
export type Up = typeof Up.Type;
export type Down = typeof Down.Type;
