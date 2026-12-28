/** 指した所。映したアプリの中のファイルと行 */
export type Pointed = { file: string; line: number };
/** 枠の中の窓。知らせを送れることだけを使う */
export type Frame = { postMessage: (message: unknown, origin: string) => void };
let last: Frame | null = null;
let asked = 0;
/** 枠が答えた印（ファイル:行:文字目）を読む。読めなければ null */
export function readMark(at: unknown): Pointed | null {
  const m = typeof at === "string" ? /^([^:]+):(\d+):\d+$/.exec(at) : null;
  return m?.[1] && m[2] ? { file: m[1], line: Number(m[2]) } : null;
}
/**
 * 枠の中の1か所を指す。枠がそこを囲み、コードの場所を答える。前に指していた印は消す。
 * null を渡すと、指すのをやめる。枠が1秒答えなければ、指せなかったことにする。
 */
export function writePoint(hit: { frame: Frame; x: number; y: number } | null): Promise<Pointed | null> {
  last?.postMessage({ t: "unpoint" }, "*");
  last = hit?.frame ?? null;
  const n = ++asked;
  if (!hit) return Promise.resolve(null);
  return new Promise((done) => {
    const end = (found: Pointed | null) => {
      removeEventListener("message", on);
      clearTimeout(late);
      // あとから別の所を指していたら、古い答えは捨てる
      done(n === asked ? found : null);
    };
    const on = (e: MessageEvent<unknown>) => {
      const m = e.data as { t?: unknown; n?: unknown; at?: unknown } | null;
      if ((e.source as unknown) === hit.frame && m && typeof m === "object" && m.t === "pointed" && m.n === n) end(readMark(m.at));
    };
    const late = setTimeout(() => end(null), 1000);
    addEventListener("message", on);
    hit.frame.postMessage({ t: "point", n, x: hit.x, y: hit.y }, "*");
  });
}
