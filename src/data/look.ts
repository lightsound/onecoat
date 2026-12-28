/** 見た目の確かめで見つかった問題。revert は、戻して直させる物（mirror/look.mjs） */
export type Bad = { revert: boolean; why: string };
/** 枠の中の窓。知らせを送れることだけを使う */
export type Frame = { postMessage: (message: unknown, origin: string) => void };
/** 枠が答えた問題の一覧を読む。形が違う物は捨てる */
export function readBad(bad: unknown): Bad[] {
  if (!Array.isArray(bad)) return [];
  return bad.flatMap((b: unknown) => {
    const one = b as { revert?: unknown; why?: unknown } | null;
    return one && typeof one === "object" && typeof one.revert === "boolean" && typeof one.why === "string"
      ? [{ revert: one.revert, why: one.why.slice(0, 300) }]
      : [];
  });
}
/**
 * 開いたばかりの枠に、見た目を調べてもらう。枠の中のアプリが動き出す（指紋を名乗る）のを待ち、少し置いてから聞く。
 * want は、直したあとに調べるとき。枠が新しいコードの指紋を名乗るまでは聞かない。
 * 15秒たっても動き出さない、答えないときは、調べられなかった理由の文を返す。答えには、その画面が使っているファイルの名前も添える。
 */
export function writeLook(find: () => Frame | null, n: number, want?: { file: string; print: string }): Promise<{ bad: Bad[]; files: string[] } | string> {
  return new Promise((done) => {
    // 枠の中の窓は、枠が画面に置かれてからでないと取れないので、使うたびに取り直す
    const post = (message: unknown) => find()?.postMessage(message, "*");
    let asked = false;
    // 調べられなかったときに、どこで止まったかを言うための数
    let named = 0;
    let other = 0;
    // 枠が名乗ったファイルの名前（この画面が使っているファイル）
    let files: string[] = [];
    const end = (found: { bad: Bad[]; files: string[] } | string) => {
      removeEventListener("message", on);
      clearTimeout(late);
      clearInterval(again);
      done(found);
    };
    /** 枠が名乗った（動き出した）。描き終わるのを少し待ってから聞く */
    const alive = (ev: Record<string, unknown> | null | undefined) => {
      named++;
      if (ev) files = Object.keys(ev).slice(0, 2000);
      // want があるときは、そのファイルがその指紋で動いていると名乗るまで待つ
      if (want && ev?.[want.file] !== want.print) {
        other++;
        return;
      }
      if (asked) return;
      asked = true;
      setTimeout(() => post({ t: "look", n }), 300);
    };
    const on = (e: MessageEvent<unknown>) => {
      if (e.source === null || (e.source as unknown) !== find()) return;
      const m = e.data as { t?: unknown; n?: unknown; bad?: unknown; err?: unknown; ev?: Record<string, unknown> | null } | null;
      if (!m || typeof m !== "object") return;
      if (m.t === "ev") alive(m.ev);
      // 枠の中で調べるコードが転んだら、その言葉を理由として返す
      if (m.t === "looked" && m.n === n) end(typeof m.err === "string" ? `threw-${m.err}` : { bad: readBad(m.bad), files });
    };
    const late = setTimeout(
      () =>
        end(
          // 理由は名前で返す（文にするのは本体）
          !find() ? "no-frame" : named === 0 ? "not-alive" : !asked ? `stale-${other}` : "no-answer",
        ),
      15_000,
    );
    // 名乗りを聞き逃していても進むように、名乗り直しを頼み続ける
    const again = setInterval(() => {
      if (!asked) post("ask");
    }, 500);
    addEventListener("message", on);
  });
}
