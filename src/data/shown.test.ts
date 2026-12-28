import { expect, test } from "bun:test";
import { countShown, readShown } from "./shown";
test("新しいコードを名乗った枠と、そのファイルを2回続けて名乗らなかった枠を、映った側に数える", () => {
  const heard = [
    { ev: { "src/A.tsx": "new" }, misses: 0 },
    { ev: { "src/A.tsx": "old" }, misses: 0 },
    { ev: { "src/B.tsx": "x" }, misses: 2 },
    // 1回名乗らなかっただけでは、読み込みの途中かもしれない
    { ev: { "src/B.tsx": "x" }, misses: 1 },
    // まだ何も名乗っていない
    { ev: null, misses: 0 },
  ];
  expect(countShown(heard, "src/A.tsx", "new")).toEqual({ of: 5, ok: 2 });
  expect(countShown([], "src/A.tsx", "new")).toEqual({ of: 0, ok: 0 });
});
test("枠に名乗り直しを頼み、全部が新しいコードを名乗ったら、すぐ枚数を返す", async () => {
  // ブラウザの窓の代わり。聞き手を1つ覚え、枠が答えたらそこへ届ける
  const g = globalThis as unknown as { addEventListener: (t: string, on: (e: unknown) => void) => void; removeEventListener: () => void };
  const real = { add: g.addEventListener, remove: g.removeEventListener };
  let on: ((e: unknown) => void) | null = null;
  g.addEventListener = (_t, f) => {
    on = f;
  };
  g.removeEventListener = () => {
    on = null;
  };
  // 1枚目はすぐ新しいコードを名乗る。2枚目は、1回目は古いコード、2回目から新しいコードを名乗る
  const asked = [0, 0];
  const frame = (i: number) => {
    const me = {
      postMessage: () => {
        const n = ++asked[i]!;
        queueMicrotask(() => on?.({ source: me, data: { t: "ev", ev: { "src/A.tsx": i === 1 && n === 1 ? "old" : "new" } } }));
      },
    };
    return me;
  };
  try {
    expect(await readShown([frame(0), frame(1)], { file: "src/A.tsx", print: "new" })).toEqual({ of: 2, ok: 2 });
    expect(asked[1]).toBe(2);
    expect(await readShown([], { file: "src/A.tsx", print: "new" })).toEqual({ of: 0, ok: 0 });
  } finally {
    g.addEventListener = real.add;
    g.removeEventListener = real.remove;
  }
});
