// 確かめ用の、いちばん小さなアプリ。mirror/host.mjs が外から起こせるかを見るだけ
import { render } from "@solidjs/web";
import { Part } from "./Part";
import { Side } from "./Side";
import "./style.css";
const root = document.querySelector("#app");
// 動いていることを、親の窓に知らせ続ける（本物の窓の確かめが聞く）
setInterval(() => parent.postMessage("fixture-alive", "*"), 200);
// 親に言われたら、わざと枠の外へ出ようとする（キャンバスが別のページに替わらない守りの確かめ。15番）
addEventListener("message", (e) => {
  if (e.source !== parent || e.data !== "fixture-escape") return;
  const tried: string[] = [];
  const attempt = (name: string, go: () => void) => {
    try {
      go();
      tried.push(`${name}:ran`);
    } catch (why) {
      // 止められた理由を、親への知らせに残す
      tried.push(`${name}:threw(${why instanceof Error ? why.name : "?"})`);
    }
  };
  attempt("top", () => {
    if (top) top.location.href = "about:blank";
  });
  attempt("open", () => {
    window.open("about:blank");
  });
  attempt("link", () => {
    const a = document.createElement("a");
    a.href = "about:blank";
    a.target = "_top";
    document.body.append(a);
    a.click();
  });
  parent.postMessage(`fixture-escape-tried ${tried.join(" ")}`, "*");
});
// 親に言われたら、画面の状態を作る、または今の状態を知らせる（直したあとに状態が残るかの確かめ。C-5）
const press = (id: string, times: number) => {
  for (let i = 0; i < times; i++) document.querySelector<HTMLButtonElement>(`#${id}`)?.click();
};
// 状態を作るのは1回だけ（確かめは、全部の枠が答えるまで何度も言う。遅い機械では、最初の1回を聞き逃す枠がある）
const made = { state: false };
addEventListener("message", (e) => {
  if (e.source !== parent) return;
  // 絵が出る前に言われたら、まだ作らない（次に言われたときに作る）
  if (e.data === "fixture-state-set" && !made.state && document.querySelector("#inner")) {
    made.state = true;
    press("inner", 2);
    press("side", 4);
    const typed = document.querySelector<HTMLInputElement>("#typed");
    if (typed) typed.value = "abc";
    document.querySelector<HTMLDetailsElement>("#open")?.setAttribute("open", "");
    if (document.querySelector("#menu")?.getAttribute("aria-expanded") !== "true") press("menu", 1);
  }
  if (e.data === "fixture-state-set" || e.data === "fixture-state-ask") {
    // 押した結果が画面に出るのは少しあと。待ってから読む
    setTimeout(() => {
      const text = (id: string) => document.querySelector(`#${id}`)?.textContent ?? "?";
      const typed = document.querySelector<HTMLInputElement>("#typed")?.value ?? "?";
      const open = document.querySelector<HTMLDetailsElement>("#open")?.open ?? false;
      const menu = document.querySelector("#menu")?.getAttribute("aria-expanded") ?? "?";
      parent.postMessage(
        `fixture-state part:${text("part")} inner:${text("inner")} side:${text("side")} typed:${typed} open:${String(open)} menu:${menu}`,
        "*",
      );
    }, 100);
  }
});
const value: unknown = import.meta.env.VITE_FIXTURE_VALUE;
if (root)
  render(
    () => (
      <>
        <p>fixture {typeof value === "string" ? value : "none"}</p>
        <Part />
        <Side />
      </>
    ),
    root,
  );
import "./break";
