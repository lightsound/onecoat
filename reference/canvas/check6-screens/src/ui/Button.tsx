import type { JSX } from "@solidjs/web";
import "./Button.css";
/// 文字のボタン
export function Button(p: { variant?: "solid" | "soft"; onClick?: () => void; children: JSX.Element }) {
  return <button type="button" class={`button ${p.variant ?? "solid"}`} onClick={() => p.onClick?.()}>{p.children}</button>;
}
