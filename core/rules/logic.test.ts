import { expect, test } from "bun:test";
import { logicNote } from "./logic";

test("処理の差が無ければ、見せる文は無い", () => {
  expect(logicNote([])).toBeNull();
});
test("変えた所は、行と、前後の書き方を言う", () => {
  expect(logicNote([{ how: "変えた", where: "button", kind: "onClick", was: "save()", now: "remove()", line: 12 }])).toBe(
    "見た目だけでなく、処理も変わりました（1か所）: 12行目 button の onClick 「save()」を「remove()」に変えた",
  );
});
test("足した所と消した所は、その書き方だけを言う", () => {
  const note = logicNote([
    { how: "足した", where: "", kind: "文", now: "console.log(1);", line: 4 },
    { how: "消した", where: "", kind: "文", was: "save();", line: 9 },
  ]);
  expect(note).toContain("4行目 「console.log(1);」を足した");
  expect(note).toContain("9行目 「save();」を消した");
});
test("多いときは3つまで言い、残りは数で言う。長い書き方は切る", () => {
  const many = Array.from({ length: 5 }, (_, i) => ({ how: "足した", where: "", kind: "文", now: "x".repeat(100), line: i + 1 }));
  const note = logicNote(many) ?? "";
  expect(note).toContain("（5か所）");
  expect(note).toContain("ほか2か所");
  expect(note).not.toContain("x".repeat(41));
});
