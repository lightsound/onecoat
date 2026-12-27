// 確かめ用の、いちばん小さなアプリ。mirror/host.mjs が外から起こせるかを見るだけ
import { render } from "@solidjs/web";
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
const value: unknown = import.meta.env.VITE_FIXTURE_VALUE;
if (root) render(() => <p>fixture {typeof value === "string" ? value : "none"}</p>, root);
