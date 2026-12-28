// 直しの記録（19番の「残す記録」）。頼みごとの種類、見せた物、モデル、考える量、指示の版、時間とトークン、確かめの結果、取り消し。
// ここは形と、表にして読む所だけ。書くのは本体（core/io/store.ts）。
export type Usage = { readonly input: number; readonly cacheWrite: number; readonly cacheRead: number; readonly output: number };
/** AIに1回頼んだときの事。ai は「stand-in」（にせのAI）か「claude」。usage は、使ったトークン（にせのAIでは null） */
export type Meta = {
  readonly ai: string;
  readonly model: string;
  readonly effort: string;
  readonly prompt: string;
  readonly seconds: number;
  readonly usage: Usage | null;
};
export type Note =
  // AIに1回頼んだ。attempt は何回目か（2は、確かめで落ちて直させた分）。shown は、見せたファイル。stop は、直さずに終わった理由
  | ({ readonly is: "ai"; readonly attempt: number; readonly kind: "fix"; readonly shown: readonly string[]; readonly stop?: string } & Meta)
  // 頼みが終わった。seconds は、頼まれてから終わるまで。why は、直さなかった理由。noticed は、確かめで気づいて見せた事
  | {
      readonly is: "end";
      readonly result: "done" | "failed";
      readonly seconds: number;
      readonly why?: string;
      readonly noticed?: string;
      readonly unlooked?: boolean;
    }
  // 人が「戻す」を押した。kept は、人が同じ所を書き直していて、戻さずに残した
  | { readonly is: "undo"; readonly result: "undone" | "kept" };
/** 記録の1行。at は書いた時刻、id は頼みの番号 */
export type Noted = { readonly at: string; readonly id: string; readonly note: Note };
const tokens = (u: Usage | null) => (u === null ? "-" : String(u.input + u.cacheWrite + u.cacheRead + u.output));
/** 1行を、人が読める1行にする */
function line(n: Noted): string {
  const head = `${n.at}  ${n.id.slice(0, 8)}`;
  const note = n.note;
  if (note.is === "ai") {
    const what = `AI ${note.attempt}回目  ${note.ai}  ${note.model}  考える量 ${note.effort}  指示 ${note.prompt}  ${note.seconds.toFixed(1)}秒  トークン ${tokens(note.usage)}  見せた物 ${note.shown.join(", ")}`;
    return `${head}  ${what}${note.stop === undefined ? "" : `  直さず: ${note.stop}`}`;
  }
  if (note.is === "undo") return `${head}  ${note.result === "kept" ? "戻さずに残した" : "戻した"}`;
  const tail = [note.why, note.noticed === undefined ? undefined : `気づいた事: ${note.noticed}`, note.unlooked ? "見た目は確かめられず" : undefined].filter(
    (t) => t !== undefined,
  );
  return `${head}  ${note.result === "done" ? "直した" : "直していない"}  ${note.seconds.toFixed(1)}秒${tail.length > 0 ? `  ${tail.join("  ")}` : ""}`;
}
/** 記録を、古い順の表（1行ずつの文）にする。何を何秒で直したかを、あとから読むため */
export const tableOf = (notes: readonly Noted[]): string => notes.map(line).join("\n");
