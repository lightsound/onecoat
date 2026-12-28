// 処理の差（11番）。見た目だけの直しは差にしない。処理の直しは、どこが変わったかを言う。
import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { changes } from "./read.mjs";

const BASE = `import { createSignal } from "solid-js";
export function Card(props: { n: number }) {
  const [on, setOn] = createSignal(false);
  const total = props.n * 2;
  return (
    <div class="p-2">
      <Show when={on()} fallback={<p class="text-sm">なし</p>}>
        <b>{total}</b>
      </Show>
      <button class="h-8" onClick={() => setOn(true)}>開く</button>
      <button class="h-8" onClick={() => setOn(false)}>閉じる</button>
    </div>
  );
}
`;
const after = (from: string | RegExp, to: string) => changes(BASE, BASE.replace(from, to), "Card.tsx");

test.each([
  ["同じコード", "開く", "開く"],
  ["class を変える", 'class="h-8" onClick={() => setOn(true)}', 'class="h-10 px-4" onClick={() => setOn(true)}'],
  ["文字を変える", "開く", "ひらく"],
  ["無いときの表示（fallback）の中の見た目を変える", "text-sm", "text-lg"],
  ["見た目だけの属性を足す", '<div class="p-2">', '<div class="p-2" title="部屋">'],
  ["ボタンを並べ替える", /(\s+<button class="h-8" onClick=\{\(\) => setOn\(true\)\}>開く<\/button>)(\s+<button.*<\/button>)/, "$2$1"],
])("見た目だけの直しは、差にしない: %s", (_name, from, to) => {
  expect(after(from, to)).toEqual([]);
});

test("押したときの動きを変えると、その行と前後を言う", () => {
  expect(after("setOn(true)", "setOn(!on())")).toEqual([{ how: "変えた", where: "", kind: "すぐ返す", was: "setOn(true)", now: "setOn(!on())", line: 10 }]);
});
test("計算を変えると、その文を言う", () => {
  expect(after("props.n * 2", "props.n * 3")).toEqual([
    { how: "変えた", where: "", kind: "文", was: "const total = props.n * 2;", now: "const total = props.n * 3;", line: 4 },
  ]);
});
test("文を足すと、足した文だけを言う（外側の文は言わない）", () => {
  expect(after("const total", "console.log(1);\n  const total")).toEqual([{ how: "足した", where: "", kind: "文", now: "console.log(1);", line: 4 }]);
});
test("動きを消すと、消した物を言う", () => {
  expect(after(" onClick={() => setOn(false)}", "")).toMatchObject([{ how: "消した", was: "setOn(false)", line: 11 }]);
});
test("動かない属性を足すと、足した物を言う", () => {
  expect(after('<button class="h-8" onClick={() => setOn(true)}>', '<button class="h-8" disabled onClick={() => setOn(true)}>')).toEqual([
    { how: "足した", where: "button", kind: "disabled", now: "true", line: 10 },
  ]);
});
test("出す出さないの条件を変えると、言う", () => {
  expect(after("when={on()}", "when={!on()}")).toMatchObject([{ how: "変えた", where: "Show", kind: "when", was: "on()", now: "!on()", line: 7 }]);
});
test("出す数を変えると、言う（数は見た目ではない）", () => {
  expect(after("<b>{total}</b>", "<b>{total + 1}</b>")).toMatchObject([{ how: "変えた", kind: "出す中身", was: "total", now: "total + 1" }]);
});
test("2つのボタンの動きが入れ替わると、どのボタンかを言う", () => {
  const swapped = BASE.replace("setOn(true)", "X").replace("setOn(false)", "setOn(true)").replace("X", "setOn(false)");
  expect(changes(BASE, swapped, "Card.tsx")).toMatchObject([
    { how: "入れ替えた", where: "開く", kind: "onClick", line: 10 },
    { how: "入れ替えた", where: "閉じる", kind: "onClick", line: 11 },
  ]);
});
test("読めないコードは、差を出さずに null", () => {
  expect(changes(BASE, "const = ;", "Card.tsx")).toBeNull();
});

/** 見本アプリの画面のコード全部 */
function sampleScreens(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sampleScreens(join(dir, e.name)) : e.name.endsWith(".tsx") && !e.name.includes(".test.") ? [join(dir, e.name)] : [],
  );
}
const SCREENS = sampleScreens(join(import.meta.dir, "../samples/tournament/src")).map((file) => ({ file, code: readFileSync(file, "utf8") }));
/** class="…" の中身の場所 */
const classesOf = (code: string) => [...code.matchAll(/class="([^"]*)"/g)].map((m) => ({ at: m.index + 'class="'.length, size: (m[1] ?? "").length }));

test("見本アプリのどの画面でも、同じコードどうしは差が無い", () => {
  expect(SCREENS.length).toBeGreaterThan(3);
  for (const s of SCREENS) expect(changes(s.code, s.code, s.file)).toEqual([]);
});
test("見本アプリのどの class を、どんな文字に書き換えても、処理の差にしない", () => {
  const withClass = SCREENS.filter((s) => classesOf(s.code).length > 0);
  expect(withClass.length).toBeGreaterThan(0);
  fc.assert(
    fc.property(fc.nat(), fc.nat(), fc.stringMatching(/^[a-z0-9 :/[\]-]{0,30}$/), (pick, which, text) => {
      const s = withClass[pick % withClass.length];
      if (s === undefined) return;
      const spots = classesOf(s.code);
      const spot = spots[which % spots.length];
      if (spot === undefined) return;
      expect(changes(s.code, s.code.slice(0, spot.at) + text + s.code.slice(spot.at + spot.size), s.file)).toEqual([]);
    }),
    { numRuns: 200 },
  );
});
