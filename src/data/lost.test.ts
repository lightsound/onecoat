import { expect, test } from "bun:test";
import { readOr, readWhile } from "./lost";
const collect = async <A>(from: AsyncIterable<A>) => {
  const got: A[] = [];
  for await (const a of from) got.push(a);
  return got;
};
test("1回だけ読む物は、読めればその値を返し、読めなければ理由を伝えて null を返す", async () => {
  const told: string[] = [];
  expect(
    await readOr(
      async () => 7,
      (w) => told.push(w),
    ),
  ).toBe(7);
  expect(told).toEqual([]);
  expect(
    await readOr(
      () => Promise.reject(new Error("外枠が答えない")),
      (w) => told.push(w),
    ),
  ).toBeNull();
  // 読む関数が、その場で投げても同じ
  expect(
    await readOr(
      () => {
        throw "x";
      },
      (w) => told.push(w),
    ),
  ).toBeNull();
  expect(told).toEqual(["外枠が答えない", "x"]);
});
test("読み続ける物は、読めなくなるまでの値を流し、理由を1回伝えて終わる", async () => {
  const told: string[] = [];
  const broken = async function* () {
    yield 1;
    yield 2;
    throw new Error("切れた");
  };
  expect(await collect(readWhile(broken, 0, (w) => told.push(w)))).toEqual([1, 2]);
  expect(told).toEqual(["切れた"]);
});
test("1つも読めないうちに読めなくなったら、理由を伝え、空の値を1回流して終わる", async () => {
  const told: string[] = [];
  const never = (): AsyncIterable<number> => {
    throw new Error("始められない");
  };
  expect(await collect(readWhile(never, 0, (w) => told.push(w)))).toEqual([0]);
  expect(told).toEqual(["始められない"]);
});
test("読めている間は、何も伝えない", async () => {
  const told: string[] = [];
  const fine = async function* () {
    yield "a";
  };
  expect(await collect(readWhile(fine, null, (w) => told.push(w)))).toEqual(["a"]);
  expect(told).toEqual([]);
});
