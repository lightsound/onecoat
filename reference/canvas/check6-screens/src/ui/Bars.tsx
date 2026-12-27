import { For } from "solid-js";
import { random } from "./types";
/// 棒グラフ
export function Bars(p: { seed: number; count: number; h: number }) {
  const list = () => { const r = random(p.seed * 131); return Array.from({ length: p.count }, () => 0.15 + 0.85 * r()); };
  return (
    <div style={{ display: "flex", "align-items": "flex-end", gap: "6px", height: `${p.h}px`, "border-bottom": "1px solid var(--line)" }}>
      <For each={list()}>{(v, i) => <span style={{ flex: "1", height: `${Math.round(v * 100)}%`, "border-radius": "5px 5px 0 0", background: i() === p.count - 1 ? "var(--accent)" : "var(--art4)" }} />}</For>
    </div>
  );
}
