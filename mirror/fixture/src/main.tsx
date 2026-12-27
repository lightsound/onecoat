// 確かめ用の、いちばん小さなアプリ。mirror/host.mjs が外から起こせるかを見るだけ
import { render } from "@solidjs/web";
import "./style.css";
const root = document.querySelector("#app");
// 動いていることを、親の窓に知らせ続ける（本物の窓の確かめが聞く）
setInterval(() => parent.postMessage("fixture-alive", "*"), 200);
const value: unknown = import.meta.env.VITE_FIXTURE_VALUE;
if (root) render(() => <p>fixture {typeof value === "string" ? value : "none"}</p>, root);
