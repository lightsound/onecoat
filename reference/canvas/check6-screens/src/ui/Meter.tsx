import { createSignal, For, onCleanup } from "solid-js";
/// 放送中の音の大きさ。動き続ける部品の代表として入れている
export function Meter(p: { count: number }) {
  const [list, set] = createSignal(Array.from({ length: p.count }, (_, i) => 0.3 + (i * 7 % 10) / 15));
  let id = 0;
  const loop = () => { set(Array.from({ length: p.count }, () => 0.2 + 0.8 * Math.random())); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  onCleanup(() => cancelAnimationFrame(id));
  return <div style={{ display: "flex", "align-items": "flex-end", gap: "4px", height: "40px" }}><For each={list()} keyed={false}>{(v) => <span style={{ width: "8px", height: `${Math.round(v() * 40)}px`, background: "var(--art4)", "border-radius": "2px" }} />}</For></div>;
}
