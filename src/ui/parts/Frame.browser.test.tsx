import { render } from "@solidjs/web";
import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { Frame } from "./Frame";
// 直したあとの「見た目の確かめ」（11番。mirror/look.mjs）。映すアプリを本当に起こし、わざと壊して、枠の中のコードが気づくかを見る
type Bad = { revert: boolean; why: string };
/** 枠を1枚開き、動き出すのを待つ。壊す、調べる、の2つを返す */
async function open() {
  const up = await commands.mirrorUp();
  const el = document.createElement("div");
  el.style.cssText = "position:relative;width:1200px;height:800px";
  document.body.replaceChildren(el);
  let frame: HTMLIFrameElement | undefined;
  const stop = render(
    () => <Frame ref={(f) => (frame = f)} src={`http://f0-${up.secret}.localhost:${up.port}/`} title="t" x={0} y={0} z={1} w={1200} h={800} />,
    el,
  );
  /** 枠から、合う知らせが届くのを待つ */
  const heard = <T,>(pick: (data: unknown) => T | undefined, send: () => void) =>
    new Promise<T>((done, fail) => {
      const late = setTimeout(() => fail(new Error("枠が答えない")), 20_000);
      const again = setInterval(send, 500);
      const on = (e: MessageEvent<unknown>) => {
        const got = e.source === frame?.contentWindow ? pick(e.data) : undefined;
        if (got === undefined) return;
        removeEventListener("message", on);
        clearTimeout(late);
        clearInterval(again);
        done(got);
      };
      addEventListener("message", on);
      send();
    });
  await heard(
    (d) => (d === "fixture-alive" ? true : undefined),
    () => {},
  );
  let n = 0;
  return {
    stop,
    breakIt: (kind: string) =>
      heard(
        (d) => (d === `fixture-broken ${kind}` ? true : undefined),
        () => frame?.contentWindow?.postMessage(`fixture-break ${kind}`, "*"),
      ),
    /** 壊してから調べる。遅い機械では、壊した直後に枠が読み直されて元に戻ることがあるので、問題が見えるまで5回までやり直す */
    async brokenLook(kinds: string[]) {
      let bad: Bad[] = [];
      for (let i = 0; i < 5 && bad.length === 0; i++) {
        for (const kind of kinds) await this.breakIt(kind);
        bad = await this.look();
      }
      return bad;
    },
    look: () => {
      const mine = ++n;
      return heard(
        (d) => {
          const m = d as { t?: string; n?: number; bad?: Bad[] } | null;
          return m && typeof m === "object" && m.t === "looked" && m.n === mine ? m.bad : undefined;
        },
        () => frame?.contentWindow?.postMessage({ t: "look", n: mine }, "*"),
      );
    },
  };
}
test("壊れていない画面では、何も言わない", async () => {
  const page = await open();
  expect(await page.look()).toEqual([]);
  page.stop();
}, 60_000);
test("横へのはみ出しと文字切れは、見せるだけの問題として言う", async () => {
  const page = await open();
  const bad = await page.brokenLook(["wide", "clip"]);
  expect(bad.map((b) => b.revert)).toEqual([false, false]);
  expect(bad[0]?.why).toBe("横にはみ出している");
  expect(bad[1]?.why.startsWith("文字が切れている")).toBe(true);
  page.stop();
}, 60_000);
test("上に別の物が重なって押せないボタンは、戻すべき問題として言う", async () => {
  const page = await open();
  const bad = await page.brokenLook(["cover"]);
  expect(bad.length).toBeGreaterThan(0);
  expect(bad.every((b) => b.revert && b.why.startsWith("押せない"))).toBe(true);
  page.stop();
}, 60_000);
test("何も出ていない画面は、戻すべき問題として言う", async () => {
  const page = await open();
  expect(await page.brokenLook(["blank"])).toEqual([{ revert: true, why: "画面に何も出ていない" }]);
  page.stop();
}, 60_000);
test("描いている途中で、少しの間だけ何も出ていない画面は、問題にしない", async () => {
  const page = await open();
  expect(await page.brokenLook(["late"])).toEqual([]);
  page.stop();
}, 60_000);
test("読みにくい色の文字は、見せるだけの問題として言う", async () => {
  const page = await open();
  const bad = await page.brokenLook(["pale"]);
  expect(bad.map((b) => b.revert)).toEqual([false]);
  expect(bad[0]?.why.startsWith("文字の色が読みにくい")).toBe(true);
  page.stop();
}, 60_000);
