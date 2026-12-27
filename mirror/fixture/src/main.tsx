// 確かめ用の、いちばん小さなアプリ。mirror/host.mjs が外から起こせるかを見るだけ
import { render } from "@solidjs/web";
const root = document.querySelector("#app");
const value: unknown = import.meta.env.VITE_FIXTURE_VALUE;
if (root) render(() => <p>fixture {typeof value === "string" ? value : "none"}</p>, root);
