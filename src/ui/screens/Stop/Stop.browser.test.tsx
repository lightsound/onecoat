import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, test } from "vitest";
import "../../design/theme.css";
import Stop from "./Stop";
import { text } from "./Stop.text";
const mount = (first: readonly string[]) => {
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const [running, setRunning] = createSignal(first);
  const stopped: string[][] = [];
  const stop = render(() => <Stop lang="ja" running={running()} onStop={(ids) => stopped.push([...ids])} />, el);
  const button = () => [...document.querySelectorAll("button")].find((b) => b.textContent === text.ja.stop);
  return { stop, stopped, setRunning, button };
};
test("止めるを押すと、動いている仕事が止まる", async () => {
  const page = mount(["a", "b"]);
  await expect.poll(() => document.querySelector('[role="status"]')?.textContent).toBe(text.ja.note(2));
  page.button()?.click();
  // 動いている仕事の全部に「止めて」が出る
  expect(page.stopped).toEqual([["a", "b"]]);
  // 仕事が止まると、数が消える
  page.setRunning([]);
  await expect.poll(() => document.querySelector('[role="status"]')?.textContent).toBe(text.ja.note(0));
  page.stop();
});
test("キャンバスが固まっていても、止めるは押せる", async () => {
  // この画面は、キャンバスの物を何も持たない（別の窓に出すので、キャンバスの窓が固まっても動く）。
  // 本当に固まらせて押す確かめは、本物の窓でする（shell/selftest.go の stopWhenFrozen）。ここでは、画面の側の約束を見る:
  // キャンバスが無くても出て、動いている仕事が無くても、ボタンは押せるまま。
  const page = mount([]);
  await expect.poll(() => page.button()).toBeTruthy();
  expect(document.querySelector("canvas")).toBeNull();
  expect(document.querySelector("iframe")).toBeNull();
  expect(page.button()?.disabled).toBe(false);
  page.button()?.click();
  expect(page.stopped).toEqual([[]]);
  page.stop();
});
test("動いている仕事を読み込めなかったとき、読み込めなかったと出す", async () => {
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const stop = render(() => <Stop lang="ja" running={[]} lost onStop={() => {}} />, el);
  await expect.poll(() => document.querySelector('[role="status"]')?.textContent).toBe(text.ja.lost);
  // 「動いている仕事はありません」とは言わない。ボタンは押せるまま
  const button = [...document.querySelectorAll("button")].find((b) => b.textContent === text.ja.stop);
  expect(button?.disabled).toBe(false);
  stop();
});
