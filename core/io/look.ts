// 直すたびの確かめのうち、見た目（11番）。直した画面を、確かめ用の別の窓で開いてもらい、枠の中のコード（mirror/look.mjs）の答えを聞く。
// 直す前の答えと比べて、増えた問題だけを言う（元からある崩れを、この直しのせいにしない）。
// 指した画面のほかに、直したファイルを使っているほかの画面も見る（同じ部品を使う画面が、知らないうちに崩れるのを防ぐ）。
import { Effect } from "effect";
import type { Problem } from "./fix";
export type Bad = { readonly revert: boolean; readonly why: string };
/** 調べる前に、枠が名乗るべき指紋（このファイルが、このコードで動いている） */
export type Want = { readonly file: string; readonly print: string };
/** 窓の答え。files は、その画面が使っているファイル（枠が名乗った指紋の名前） */
export type Looked = { readonly bad: readonly Bad[]; readonly files: readonly string[] };
/** ほかの画面は、並びの先頭からこの数まで見る（確かめ用の窓で同時に開く枚数を、増やしすぎない）。それより後ろの画面は、まだ見ない */
const OTHERS = 3;
const near = (path: string, others: readonly string[]) => others.filter((o) => o !== path).slice(0, OTHERS);
/** ask は、画面を開いて調べてもらう役。調べられなければ null（確かめ用の窓が無い、時間切れ、新しいコードが映らない） */
export function screenLook(ask: (path: string, seconds: number, want?: Want) => Effect.Effect<Looked | null>) {
  const base = new Map<string, { readonly had: ReadonlySet<string>; readonly files: ReadonlySet<string> }>();
  const keep = (path: string, seen: Looked) => base.set(path, { had: new Set(seen.bad.map((b) => b.why)), files: new Set(seen.files) });
  /** 1枚を調べ、増えた問題を返す。調べられなければ "cannot" */
  const one = (path: string, want: Want) =>
    Effect.gen(function* () {
      const was = base.get(path);
      // 直す前を覚えていない画面は、比べられないので調べない
      if (was === undefined) return "cannot" as const;
      const seen = yield* ask(path, 20, want);
      if (seen === null) return "cannot" as const;
      const added = seen.bad.filter((b) => !was.had.has(b.why));
      // 戻すことになる直しは、覚えを書き換えない（コードが元に戻るので）
      if (!added.some((b) => b.revert)) keep(path, seen);
      return added;
    });
  return {
    /** 直す前の様子を覚える（AIが考えている間に動かす）。others は、並んでいるほかの画面 */
    before: (path: string, others: readonly string[] = []) =>
      // 同時に開いて調べてもらう（1枚ずつだと、AIの答えより遅くなる）
      Effect.forEach(
        [path, ...near(path, others)],
        (p) =>
          // 直す前の様子は、5秒だけ待つ（確かめ用の窓が答えない機械で、直しを長く待たせない）
          Effect.map(ask(p, 5), (seen) => {
            if (seen === null) base.delete(p);
            else keep(p, seen);
          }),
        { concurrency: "unbounded", discard: true },
      ),
    /**
     * 書いたあとに調べる。指した画面を調べられなければ "cannot"。増えた問題のうち、戻すべき物があればそれを、無ければ見せるだけの物を返す。
     * 指した画面が無事なら、直したファイルを使っているほかの画面も調べる。そちらの問題には、どの画面かを添える。
     */
    after: (path: string, want: Want, others: readonly string[] = []): Effect.Effect<Problem | null | "cannot"> =>
      Effect.gen(function* () {
        const here = yield* one(path, want);
        if (here === "cannot") return "cannot";
        const found = here.map((b) => ({ revert: b.revert, why: b.why }));
        if (!found.some((b) => b.revert)) {
          const using = near(path, others).filter((o) => base.get(o)?.files.has(want.file));
          const all = yield* Effect.forEach(using, (o) => Effect.map(one(o, want), (there) => ({ o, there })), { concurrency: "unbounded" });
          for (const { o, there } of all) {
            // ほかの画面を調べられなかったときは、指した画面の結果だけで進める
            if (there === "cannot") continue;
            for (const b of there) found.push({ revert: b.revert, why: `ほかの画面（${o}）: ${b.why}` });
          }
        }
        const worst = found.filter((b) => b.revert);
        const say = (worst.length > 0 ? worst : found).slice(0, 3).map((b) => b.why);
        return say.length === 0 ? null : { revert: worst.length > 0, why: say.join("\n") };
      }),
  };
}
