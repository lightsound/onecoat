import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import "../design/theme.css";
import { Stage } from "./Stage";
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
// 15番の「疑わしいときは、枠を開き直す」。映すアプリを本当に起こして見る（checks/mirror-commands.ts）
test("枠が古いコードのままなら、今の指紋を伝えると、その枠は自分で開き直す。合っていれば、何もしない", async () => {
  const up = await commands.mirrorUp();
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const alive = hear((said) => said === "fixture-alive");
  // 枠が名乗る指紋を聞く
  const prints = new Set<string>();
  const on = (e: MessageEvent<{ t?: string; ev?: Record<string, string> } | null>) => {
    const print = e.data && typeof e.data === "object" && e.data.t === "ev" ? e.data.ev?.["src/main.tsx"] : undefined;
    if (print) prints.add(print);
  };
  addEventListener("message", on);
  const [fresh, setFresh] = createSignal<{ file: string; print: string } | null>(null);
  const stop = render(
    () => (
      <div style={{ height: "600px" }}>
        <Stage label="c" cells={three} failed="" fresh={fresh()} frameOf={(slot) => `http://f${slot}-${up.secret}.localhost:${up.port}/`} />
      </div>
    ),
    el,
  );
  await expect.poll(() => alive.count(), { timeout: 30_000 }).toBe(3);
  alive.stop();
  const frames = [...document.querySelectorAll("iframe")];
  const loads = { n: 0 };
  for (const f of frames) f.addEventListener("load", () => loads.n++);
  // 前のテストが直したファイルを元に戻した知らせが、遅れて届くことがある。1.5秒のあいだ読み直しが無くなるまで待つ
  for (let had = -1; had !== loads.n;) {
    had = loads.n;
    await new Promise((r) => setTimeout(r, 1500));
  }
  prints.clear();
  for (const f of frames) f.contentWindow?.postMessage("ask", "*");
  await expect.poll(() => prints.size, { timeout: 10_000 }).toBe(1);
  removeEventListener("message", on);
  loads.n = 0;
  // 合っている指紋: 2.5秒待っても、開き直さない
  setFresh({ file: "src/main.tsx", print: [...prints][0]! });
  await new Promise((r) => setTimeout(r, 2500));
  expect(loads.n).toBe(0);
  // 違う指紋（枠のほうが古い）: 3枚とも開き直す
  setFresh({ file: "src/main.tsx", print: "0000000000000000" });
  await expect.poll(() => loads.n, { timeout: 10_000 }).toBe(3);
  stop();
}, 60_000);
