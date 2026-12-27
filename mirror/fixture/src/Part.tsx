import { createSignal } from "solid-js";
// 直して保存したあとに、画面の状態がどこまで残るかを見るための部品（C-5）。確かめは、下の文字の v1 を v2 に書き換える
export function Part() {
  const [inner, setInner] = createSignal(0);
  return (
    <div>
      <span id="part">part-v1</span>
      <button id="inner" onClick={() => setInner((n) => n + 1)}>
        {inner()}
      </button>
      <input id="typed" aria-label="typed" />
      <details id="open">
        <summary>more</summary>
      </details>
      {/* 見た目の確かめ用。下の「出さない」を「出す」に書き換えると、画面全体にかぶさって、ボタンが押せなくなる */}
      <i id="veil" style="position:fixed;inset:0;display:none" />
    </div>
  );
}
