// 直すたびの確かめのうち、見た目（11番）。直した画面を、確かめ用の別の窓で開いてもらい、枠の中のコード（mirror/look.mjs）の答えを聞く。
// 直す前の答えと比べて、増えた問題だけを言う（元からある崩れを、この直しのせいにしない）。
import { Effect } from "effect";
import type { Problem } from "./fix";
export type Bad = { readonly revert: boolean; readonly why: string };
/** 調べる前に、枠が名乗るべき指紋（このファイルが、このコードで動いている） */
export type Want = { readonly file: string; readonly print: string };
/** ask は、画面を開いて調べてもらう役。調べられなければ null（確かめ用の窓が無い、時間切れ、新しいコードが映らない） */
export function screenLook(ask: (path: string, want?: Want) => Effect.Effect<readonly Bad[] | null>) {
  const base = new Map<string, ReadonlySet<string>>();
  return {
    /** 直す前の様子を覚える（AIが考えている間に動かす） */
    before: (path: string) =>
      Effect.gen(function* () {
        const found = yield* ask(path);
        if (found === null) base.delete(path);
        else base.set(path, new Set(found.map((b) => b.why)));
      }),
    /** 書いたあとに調べる。増えた問題のうち、戻すべき物があればそれを、無ければ見せるだけの物を返す */
    after: (path: string, want: Want): Effect.Effect<Problem | null> =>
      Effect.gen(function* () {
        const had = base.get(path);
        const found = yield* ask(path, want);
        if (found === null || had === undefined) return null;
        const added = found.filter((b) => !had.has(b.why));
        const worst = added.filter((b) => b.revert);
        if (worst.length === 0) base.set(path, new Set(found.map((b) => b.why)));
        const say = (worst.length > 0 ? worst : added).slice(0, 3).map((b) => b.why);
        return say.length === 0 ? null : { revert: worst.length > 0, why: say.join("\n") };
      }),
  };
}
