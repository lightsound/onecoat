import type { Arrival } from "../ui/types";
/** 届くまでの出来事を、画面が受け取る1つの値に直す。途中で切れたら、最後の値を残して lost にする。画面を離れたら、すぐ購読を止める */
export function arrival<T>(read: () => Promise<T | null> | AsyncIterable<T | null>): AsyncIterable<Arrival<T>> {
  return { [Symbol.asyncIterator]() {
    let from: AsyncIterator<T | null> | undefined, last: Arrival<T> | undefined, over = false;
    const start = () => { const source = read(); return Symbol.asyncIterator in source ? source[Symbol.asyncIterator]() : (async function* () { yield await source; })(); };
    const end = { done: true as const, value: undefined };
    return {
      async next() {
        if (over) return end;
        if (!last) return { done: false, value: (last = { is: "loading" }) };
        try {
          const step = await (from ??= start()).next();
          if (step.done) return end;
          last = step.value === null ? { is: "missing" } : { is: "ready", value: step.value, lost: false };
        } catch { over = true; last = last.is === "ready" ? { ...last, lost: true } : { is: "failed" }; }
        return { done: false, value: last };
      },
      async return() { over = true; await from?.return?.(); return end; },
    };
  } };
}
export const whenReady = <T, U>(a: Arrival<T>, f: (value: T) => U): Arrival<U> => (a.is === "ready" ? { ...a, value: f(a.value) } : a);
