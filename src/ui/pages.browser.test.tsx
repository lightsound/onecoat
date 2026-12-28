import { render } from "@solidjs/web";
import { afterEach, expect, test, vi } from "vitest";
import "./design/theme.css";
// ページ（src/app/pages）を丸ごと出して見る。src/app の下に置くと、本体のテスト（bun test ./src/app）が拾って動かせないので、ここに置く
// 外枠も本体も答えない世界のまね。1回だけ読む物（映すアプリ）は断られ、読み続ける物（相談の一覧、コードの知らせ）は最初から切れる
const notes: string[] = [];
vi.mock("../data/mygo", () => {
  const ok = () => Promise.resolve();
  return {
    Core: {
      mirror: () => Promise.reject(new Error("外枠が答えない")),
      note: (what: string) => {
        notes.push(what);
        return Promise.resolve();
      },
      open: ok,
      up: ok,
      stop: ok,
      browse: ok,
    },
  };
});
vi.mock("../data/link", async (real) => {
  const cut = () => ({ [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error("切れた")) }) });
  return { ...(await real<typeof import("../data/link")>()), readRuns: cut, readCode: cut };
});
let stop = () => {};
const show = (Page: () => unknown) => {
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  notes.length = 0;
  stop = render(Page as Parameters<typeof render>[0], el);
};
const said = () => [...document.querySelectorAll('[role="status"]')].map((p) => p.textContent);
afterEach(() => stop());
test("作業机: 読めなかった3つを、それぞれ文で出し、理由を外枠の記録に残す。頼む欄は使えるまま", async () => {
  const { default: Desk } = await import("../app/pages/Desk");
  show(Desk);
  await expect.poll(() => document.querySelector('[role="alert"]')?.textContent).toBe("映すアプリを読み込めませんでした");
  await expect.poll(said).toEqual(["相談の一覧を読み込めませんでした", "直したあとの知らせを読み込めませんでした。映した画面が古いままのことがあります。"]);
  expect(notes).toEqual(expect.arrayContaining(["lost asks 切れた", "lost mirror 外枠が答えない", "lost code 切れた"]));
  expect(document.querySelector("textarea, input")).toBeTruthy();
});
test("止めるボタンの窓: 動いている仕事を読めなかったら、そう出す。「ありません」とは言わない", async () => {
  const { default: Stop } = await import("../app/pages/Stop");
  show(Stop);
  await expect.poll(said).toEqual(["動いている仕事を読み込めませんでした"]);
  expect(notes).toEqual(["lost stop 切れた"]);
});
