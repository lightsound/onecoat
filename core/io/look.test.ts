import { expect, test } from "bun:test";
import { Effect } from "effect";
import { screenLook, type Bad } from "./look";
const run = <A>(e: Effect.Effect<A>) => Effect.runPromise(e);
/** 順に決まった答えを返す、にせの窓 */
const fake = (answers: readonly (readonly Bad[] | null)[]) => {
  let i = 0;
  return screenLook(() => Effect.sync(() => answers[i++] ?? null));
};
const want = { file: "src/A.tsx", print: "p" };
const wide: Bad = { revert: false, why: "横にはみ出している" };
const dead: Bad = { revert: true, why: "押せない: button「入る」" };
test("元からある問題は言わない。増えた問題だけを言う", async () => {
  const look = fake([[wide], [wide], [wide, dead]]);
  await run(look.before("/a"));
  expect(await run(look.after("/a", want))).toBeNull();
  expect(await run(look.after("/a", want))).toEqual({ revert: true, why: dead.why });
});
test("戻すべき問題が無ければ、見せるだけの問題として言う", async () => {
  const look = fake([[], [wide]]);
  await run(look.before("/a"));
  expect(await run(look.after("/a", want))).toEqual({ revert: false, why: wide.why });
});
test("調べられなかったとき、直す前を覚えていない画面では、調べられなかったと言う", async () => {
  const none = fake([null, [dead]]);
  await run(none.before("/a"));
  expect(await run(none.after("/a", want))).toBe("cannot");
  // 直す前を覚えていない画面は、聞きもしない
  const other = fake([[], [dead]]);
  await run(other.before("/a"));
  expect(await run(other.after("/b", want))).toBe("cannot");
});
