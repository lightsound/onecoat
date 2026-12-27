import type { JSX } from "@solidjs/web";
import "./Badge.css";
/// 状態を表す小さな札
export function Badge(p: { tone: "good" | "wait" | "bad" | "plain"; children: JSX.Element }) {
  return <span class={`badge ${p.tone}`}>{p.children}</span>;
}
