/** 購読を AsyncIterable にする。やめたら、次の変化を待たずにすぐ止まる */
export function stream<A, B>(subscribe: (next: (value: A) => void) => () => unknown, make: (value: A) => B): AsyncIterable<B> {
  return {
    [Symbol.asyncIterator]() {
      let latest: { value: A } | null = null,
        over = false,
        wake = () => {};
      const stop = subscribe((value) => {
        latest = { value };
        wake();
      });
      return {
        async next() {
          while (!latest && !over)
            await new Promise<void>((ok) => {
              wake = ok;
            });
          if (over || !latest) return { done: true, value: undefined };
          const { value } = latest;
          latest = null;
          return { done: false, value: make(value) };
        },
        async return() {
          over = true;
          stop();
          wake();
          return { done: true, value: undefined };
        },
      };
    },
  };
}
