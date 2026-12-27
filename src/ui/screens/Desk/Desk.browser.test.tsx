import { render } from "@solidjs/web";
import { expect, test, vi } from "vitest";
import { commands } from "vitest/browser";
import { text } from "./Desk.text";
import "../../design/theme.css";
import { writePoint, type Pointed } from "../../../data/point";
import Side from "../Side/Side";
import { createSignal } from "solid-js";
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

// ---- ここから下は、映すアプリを本当に起こして見る（確かめ用アプリ mirror/fixture の写し。checks/mirror-commands.ts） ----
declare module "vitest/browser" {
  interface BrowserCommands {
    mirrorUp: () => Promise<{ port: number; secret: string }>;
    mirrorEdit: () => Promise<boolean>;
  }
}
/** 縦に3枚。どれも窓に入る */
const three = [0, 1, 2].map((i) => ({ id: `s${i}`, x: 0, y: i * 1000 }));
/** 枠の中のアプリから届く知らせを聞き、合う知らせを送ってきた枠を数える */
const hear = (want: (said: string) => boolean) => {
  const from = new Set<MessageEventSource>();
  const on = (e: MessageEvent<unknown>) => {
    if (typeof e.data === "string" && want(e.data) && e.source) from.add(e.source);
  };
  addEventListener("message", on);
  return { count: () => from.size, stop: () => removeEventListener("message", on) };
};
/** 映すアプリを起こし、作業机に3枚並べ、3枚とも動き出すまで待つ */
const mirrored = async () => {
  const up = await commands.mirrorUp();
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const alive = hear((said) => said === "fixture-alive");
  const stop = render(
    () => (
      <Desk lang="ja" canvasName="c" cells={three} side={null} frameOf={(slot) => `http://f${slot}-${up.secret}.localhost:${up.port}/`} onReady={() => {}} />
    ),
    el,
  );
  await expect.poll(() => alive.count(), { timeout: 30_000 }).toBe(3);
  alive.stop();
  return { stop, frames: () => [...document.querySelectorAll("iframe")] };
};
test("映すアプリを選ぶと、その画面がキャンバスに並ぶ", async () => {
  const desk = await mirrored();
  expect(desk.frames()).toHaveLength(3);
  // 枠ごとに、名前の違う住所で映す（1枚が固まっても、ほかを守るため）
  expect(new Set(desk.frames().map((f) => new URL(f.src).hostname)).size).toBe(3);
  desk.stop();
}, 60_000);
test("映したアプリのファイルを直して保存すると、キャンバスの画面が変わる", async () => {
  const desk = await mirrored();
  const edited = hear((said) => said === "fixture-edited");
  expect(await commands.mirrorEdit()).toBe(true);
  await expect.poll(() => edited.count(), { timeout: 30_000 }).toBe(3);
  edited.stop();
  desk.stop();
}, 90_000);
test("キャンバスを動かして戻しても、映した画面は読み直さない", async () => {
  const desk = await mirrored();
  const had = desk.frames();
  const loads = { n: 0 };
  for (const f of had) f.addEventListener("load", () => loads.n++);
  const board = document.querySelector("canvas")?.parentElement;
  const pan = async (dy: number) => {
    for (let i = 0; i < 10; i++) {
      board?.dispatchEvent(new WheelEvent("wheel", { deltaY: dy / 10, bubbles: true, cancelable: true }));
      await new Promise((r) => requestAnimationFrame(r));
    }
    await new Promise((r) => setTimeout(r, 500));
  };
  // 3枚とも窓の外へ出るまで動かし、戻す
  await pan(4000);
  expect(had.every((f) => f.getBoundingClientRect().bottom < 0)).toBe(true);
  await pan(-4000);
  expect(desk.frames()).toEqual(had);
  expect(had.every((f) => f.getBoundingClientRect().bottom > 0)).toBe(true);
  expect(loads.n).toBe(0);
  desk.stop();
}, 60_000);
test("映した画面の中のリンクで、キャンバスは別のページに替わらない", async () => {
  const desk = await mirrored();
  const here = location.href;
  // 確かめ用アプリに、3通りで外へ出ようとさせる（窓ごと別のページへ行く、新しい窓を開く、外向きのリンクを押す）
  const tried = hear((said) => said.startsWith("fixture-escape-tried"));
  for (const f of desk.frames()) f.contentWindow?.postMessage("fixture-escape", "*");
  await expect.poll(() => tried.count(), { timeout: 15_000 }).toBe(3);
  tried.stop();
  // そのあとも、同じページに、キャンバスと3枚の枠があり、枠の中は動いている
  const still = hear((said) => said === "fixture-alive");
  await expect.poll(() => still.count(), { timeout: 15_000 }).toBe(3);
  still.stop();
  expect(location.href).toBe(here);
  expect(document.querySelector("canvas")).not.toBeNull();
  expect(desk.frames()).toHaveLength(3);
  desk.stop();
}, 60_000);
test("映した画面の1か所を押すと、そこに印が付き、次の頼みはその所への頼みになる", async () => {
  const up = await commands.mirrorUp();
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const alive = hear((said) => said === "fixture-alive");
  const asked: { text: string; at: Pointed | null }[] = [];
  // 作業机のページ（src/app/pages/Desk.tsx）と同じつなぎ方
  const [pointed, setPointed] = createSignal<Pointed | null>(null);
  const stop = render(
    () => (
      <Desk
        lang="ja"
        canvasName="c"
        cells={three}
        frameOf={(slot) => `http://f${slot}-${up.secret}.localhost:${up.port}/`}
        onPoint={(hit) => void writePoint(hit).then(setPointed)}
        side={
          <Side
            lang="ja"
            asks={[]}
            files={[]}
            target={pointed()}
            onAsk={(text) => asked.push({ text, at: pointed() })}
            onUndo={() => {}}
            onLink={() => {}}
            onPick={() => {}}
          />
        }
      />
    ),
    el,
  );
  await expect.poll(() => alive.count(), { timeout: 30_000 }).toBe(3);
  alive.stop();
  // 枠の中で印を付けたという答え（指した所のコードの場所つき）を聞く
  const marked: unknown[] = [];
  const on = (e: MessageEvent<{ t?: string; at?: unknown } | null>) => {
    if (e.data && typeof e.data === "object" && e.data.t === "pointed") marked.push(e.data.at);
  };
  addEventListener("message", on);
  // 1枚目の枠の上を、要素に当たるまで少しずつ場所を変えて押す（枠は5分の1に縮んでいる）
  const board = document.querySelector("canvas")!;
  const box = board.getBoundingClientRect();
  for (let y = 44; y < 120 && !pointed(); y += 4) {
    board.dispatchEvent(new MouseEvent("click", { clientX: box.left + 60, clientY: box.top + y, bubbles: true }));
    await new Promise((r) => setTimeout(r, 150));
  }
  removeEventListener("message", on);
  expect(pointed()?.file).toMatch(/^src\/.+\.tsx$/);
  expect(marked.at(-1)).toMatch(/^src\/.+\.tsx:\d+:\d+$/);
  // 横の画面に、指している所が出る。頼むと、その所が付く
  await expect.poll(() => document.body.textContent).toContain(`指している所: ${pointed()?.file} の ${pointed()?.line}行目`);
  const field = document.querySelector("textarea")!;
  field.value = "角を丸く";
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 50));
  field.form?.requestSubmit();
  expect(asked).toEqual([{ text: "角を丸く", at: pointed() }]);
  expect(asked[0]?.at?.line).toBeGreaterThan(0);
  stop();
}, 60_000);
