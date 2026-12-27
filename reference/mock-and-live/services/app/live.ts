// 「変わったら知らせる」形を Solid 2.0 がそのまま受け取れる形にする（3つのサービスで共通）
export async function* live<T>(start: (emit: (v: T) => void, fail: (e: unknown) => void) => () => void): AsyncGenerator<T> {
  const q: T[] = []; let wake = () => {}, err: unknown, bad = false; const stop = start((v) => { q.push(v); wake(); }, (e) => { err = e; bad = true; wake(); });
  try { for (;;) { while (q.length) yield q.splice(0).at(-1)!; if (bad) throw err; await new Promise<void>((r) => (wake = r)); } } finally { stop(); }
}
