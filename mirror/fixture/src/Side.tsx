import { createSignal } from "solid-js";
// 直さない隣の部品。隣を直したときに、こちらの状態が残るかを見る（C-5）
export function Side() {
  const [side, setSide] = createSignal(0);
  return (
    <button id="side" onClick={() => setSide((n) => n + 1)}>
      {side()}
    </button>
  );
}
