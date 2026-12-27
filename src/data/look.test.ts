import { expect, test } from "bun:test";
import { readBad } from "./look";
test("枠が答えた問題の一覧を読む。形が違う物は捨て、長すぎる文は切る", () => {
  expect(readBad([{ revert: true, why: "押せない" }, { revert: "x", why: "y" }, null, "z", { revert: false, why: "あ".repeat(400) }])).toEqual([
    { revert: true, why: "押せない" },
    { revert: false, why: "あ".repeat(300) },
  ]);
  expect(readBad("x")).toEqual([]);
});
