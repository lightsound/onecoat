// 確かめ用の、いちばん小さなアプリ。mirror/host.mjs が外から起こせるかを見るだけ
import { render } from "@solidjs/web";
const root = document.querySelector("#app");
if (root) render(() => <p>fixture</p>, root);
