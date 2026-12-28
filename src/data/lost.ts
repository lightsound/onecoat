/** 読めなかった理由を、短い文にする */
const whyOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** 1回だけ読む。読めなかったら、理由を tell に渡し、null を返す（画面が「読み込めませんでした」と出せるように） */
export const readOr = async <A>(read: () => Promise<A>, tell: (why: string) => void): Promise<A | null> => {
  try {
    return await read();
  } catch (e) {
    tell(whyOf(e));
    return null;
  }
};
/**
 * 読み続ける。途中で読めなくなったら、理由を tell に渡して終わる（最後に読めた値は、読む側に残る）。
 * 1つも読めないうちに読めなくなったら、empty を1回流してから終わる（読む側に、値の無いまま終わらせない）
 */
export async function* readWhile<A, B>(read: () => AsyncIterable<A>, empty: B, tell: (why: string) => void): AsyncGenerator<A | B, void, undefined> {
  let any = false;
  try {
    for await (const value of read()) {
      any = true;
      yield value;
    }
  } catch (e) {
    tell(whyOf(e));
    if (!any) yield empty;
  }
}
