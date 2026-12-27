import { render } from "@solidjs/web";
import { expect, test, vi } from "vitest";
import { text } from "./Desk.text";
import "../../design/theme.css";
import Desk from "./Desk";
test("キャンバスに画面の四角が出る", async () => {
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  let name = "";
  const stop = render(() => <Desk lang="ja" canvasName="c" cells={[{ id: "a", x: 0, y: 0 }]} side={null} onReady={(n) => (name = n)} />, el);
  await expect.poll(() => name).not.toBe("");
  // 真ん中の四角（明るい）と、右下の背景（暗い）を絵から読む
  const read = () => {
    const cv = document.querySelector("canvas")!,
      copy = new OffscreenCanvas(cv.width || 1, cv.height || 1),
      g = copy.getContext("2d")!;
    cv.dispatchEvent(new WheelEvent("wheel", { deltaY: 0, cancelable: true, bubbles: true })); // 描いた直後でないと、WebGPUの絵は読めない
    g.drawImage(cv, 0, 0);
    return [g.getImageData(45, 60, 1, 1).data[0]! > 200, g.getImageData(cv.width - 2, cv.height - 2, 1, 1).data[0]! < 80];
  };
  await expect.poll(read).toEqual([true, true]);
  stop();
});
test("キャンバスを描けないとき、描けないと文を出す", async () => {
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  // WebGPUもWebGLも使えない環境のまね
  vi.stubGlobal("navigator", { gpu: undefined });
  const none = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  let name = "";
  const stop = render(() => <Desk lang="ja" canvasName="c" cells={[{ id: "a", x: 0, y: 0 }]} side={null} onReady={(n) => (name = n)} />, el);
  await expect.poll(() => name).toMatch(/^none /);
  await expect.poll(() => document.querySelector('[role="alert"]')?.textContent).toBe(text.ja.cannotDraw);
  none.mockRestore();
  vi.unstubAllGlobals();
  stop();
});
