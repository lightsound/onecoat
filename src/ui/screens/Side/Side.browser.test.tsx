import { render } from "@solidjs/web";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../design/theme.css";
import Side from "./Side";
import { 二千件, 相談が2件 } from "./Side.stories";
let stop = () => {};
const show = (args: Parameters<typeof Side>[0]) => {
  const el = document.createElement("div");
  el.style.cssText = "height:780px;width:360px";
  document.body.replaceChildren(el);
  stop = render(() => <Side {...args} />, el);
};
afterEach(() => stop());
test("直したあとだけ「戻す」が出る", async () => {
  const undone: string[] = [];
  show({ ...相談が2件.args, onUndo: (id: string) => undone.push(id) });
  await expect.element(page.getByRole("button", { name: "戻す" })).toBeVisible();
  expect(page.getByRole("button", { name: "戻す" }).elements()).toHaveLength(1);
  await userEvent.click(page.getByRole("button", { name: "戻す" }));
  expect(undone).toEqual(["a1"]);
});
test("AIの文に混ざったHTMLは文字として出る", async () => {
  const bad = '<img src=x onerror="window.__hit=1"> [押す](javascript:window.__hit=1)';
  show({ ...相談が2件.args, asks: [{ id: "x", asked: "x", state: "done", said: bad, screens: [] }] });
  await expect.element(page.getByText("<img", { exact: false })).toBeVisible();
  expect(document.querySelectorAll("article img, article a")).toHaveLength(0);
});
test("二千件あっても、描くのは見えている分だけ", async () => {
  const t = performance.now();
  show(二千件.args);
  await expect.element(page.getByText("頼みごと 0", { exact: true })).toBeVisible();
  console.log("二千件", Math.round(performance.now() - t) + "ms", document.querySelectorAll("article").length + "枚");
  expect(document.querySelectorAll("article").length).toBeLessThan(40);
});
test("直せなかったとき、直していないことと理由を出す", async () => {
  show({ ...相談が2件.args, asks: [{ id: "x", asked: "角を丸く", state: "failed", said: "直していません。その名札はない: button9", screens: [] }] });
  await expect.element(page.getByText("直していません", { exact: true })).toBeVisible();
  await expect.element(page.getByText("その名札はない: button9", { exact: false })).toBeVisible();
  expect(page.getByRole("button", { name: "戻す" }).elements()).toHaveLength(0);
});
test("戻せなかったとき（人が同じ所を書き直していた）、戻していないと出す", async () => {
  show({ ...相談が2件.args, asks: [{ id: "x", asked: "角を丸く", state: "done", said: "直しました", screens: [], kept: true }] });
  await expect.element(page.getByText("戻していません。", { exact: false })).toBeVisible();
});
test("直したが見た目を確かめられなかったとき、そのことを出す", async () => {
  show({ ...相談が2件.args, asks: [{ id: "x", asked: "角を丸く", state: "done", said: "直しました", screens: [], unlooked: true }] });
  await expect.element(page.getByText("見た目は確かめられませんでした")).toBeVisible();
});
test("相談の一覧を読み込めなかったとき、読み込めなかったと出す", async () => {
  show({ ...相談が2件.args, asks: [], asksLost: true });
  await expect.element(page.getByText("相談の一覧を読み込めませんでした")).toBeVisible();
  // 読めているときは、出さない
  show(相談が2件.args);
  await expect.element(page.getByRole("button", { name: "戻す" })).toBeVisible();
  expect(page.getByText("相談の一覧を読み込めませんでした").elements()).toHaveLength(0);
});
test("直したあとの知らせを読み込めなかったとき、そのことを出す", async () => {
  show({ ...相談が2件.args, codeLost: true });
  await expect.element(page.getByText("直したあとの知らせを読み込めませんでした。", { exact: false })).toBeVisible();
  // 相談の一覧は、そのまま出ている
  await expect.element(page.getByRole("button", { name: "戻す" })).toBeVisible();
});
