import { render } from "@solidjs/web";
import { expect, test } from "vitest";
import { hear, mirrorEdited, mirrorStage } from "../../../checks/browser-kit";
import { Frame } from "./Frame";
// Q21の答え「消えて困る物（開いた欄など）だけ、ツールが同じ操作をやり直して戻す」（mirror/reopen.mjs）。映すアプリを本当に起こして見る。
// 部品だけが替わる道は、本物の窓の確かめ（shell/selftest.go の「状態」）が見る。ここは、枠ごと読み直される道
test("枠ごと読み直されても、開いていた欄とメニューは、開き直る", async () => {
  const { el, alive, frameOf } = await mirrorStage();
  let frame: HTMLIFrameElement | undefined;
  const stop = render(() => <Frame ref={(f) => (frame = f)} src={frameOf(0)} title="t" x={0} y={0} z={1} w={1200} h={800} />, el);
  const say = (word: string) => frame?.contentWindow?.postMessage(word, "*");
  const opened = (said: string) => said.startsWith("fixture-state ") && said.endsWith(" open:true menu:true");
  await expect.poll(() => alive.count(), { timeout: 30_000 }).toBe(1);
  alive.stop();
  // 欄とメニューを開く
  const made = hear(opened);
  say("fixture-state-set");
  await expect.poll(() => made.count(), { timeout: 10_000 }).toBe(1);
  made.stop();
  // 入口のファイルを直す。部品の入れ替えでは済まず、枠ごと読み直される
  expect(await mirrorEdited(1)).toBe(1);
  // 読み直したあと、何もしなくても、開いている
  const kept = hear(opened);
  await expect
    .poll(
      () => {
        say("fixture-state-ask");
        return kept.count();
      },
      { timeout: 10_000, interval: 300 },
    )
    .toBe(1);
  kept.stop();
  stop();
});
