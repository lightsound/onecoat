import type { Frame } from "./point";
/** 枠1枚の様子。ev は、枠が最後に名乗った指紋の一覧（まだ名乗っていなければ null）。misses は、そのファイルを名乗らなかった回数 */
export type Heard = { ev: Record<string, unknown> | null; misses: number };
/**
 * 何枚の枠が、そのファイルの新しいコードで動いているかを数える。
 * そのファイルを使っていない枠（2回続けて、そのファイルを名乗らなかった枠）も、映った側に数える。1回だけでは、読み込みの途中かもしれないので数えない。
 */
export function countShown(heard: readonly Heard[], file: string, print: string): { of: number; ok: number } {
  const ok = heard.filter((h) => h.ev !== null && (h.ev[file] === print || (!(file in h.ev) && h.misses >= 2))).length;
  return { of: heard.length, ok };
}
/**
 * 出している枠の全部が、そのファイルの新しいコードで動くまで待ち、枚数を返す（15番の「映った」と言う条件）。
 * 枠に名乗り直しを頼み続け、全部がそろったらすぐ返す。4秒たってもそろわなければ、その時の枚数を返す。
 */
export function readShown(frames: readonly Frame[], fresh: { file: string; print: string }): Promise<{ of: number; ok: number }> {
  return new Promise((done) => {
    const heard = new Map<Frame, Heard>(frames.map((f) => [f, { ev: null, misses: 0 }]));
    const now = () => countShown([...heard.values()], fresh.file, fresh.print);
    const end = () => {
      removeEventListener("message", on);
      clearTimeout(late);
      clearInterval(again);
      done(now());
    };
    const on = (e: MessageEvent<unknown>) => {
      const one = heard.get(e.source as unknown as Frame);
      const m = e.data as { t?: unknown; ev?: Record<string, unknown> | null } | null;
      if (!one || !m || typeof m !== "object" || m.t !== "ev" || !m.ev) return;
      one.misses = fresh.file in m.ev ? 0 : one.misses + 1;
      one.ev = m.ev;
      const at = now();
      if (at.ok === at.of) end();
    };
    const late = setTimeout(end, 4000);
    const ask = () => {
      for (const f of frames) f.postMessage("ask", "*");
    };
    const again = setInterval(ask, 300);
    addEventListener("message", on);
    if (frames.length === 0) end();
    else ask();
  });
}
