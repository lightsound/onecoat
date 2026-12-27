import type { JSX } from "@solidjs/web";
import { color, px } from "./types";
import type { Color } from "./types";
import "./Text.css";
const sizes = { xs: 12, sm: 14, md: 16, lg: 20, xl: 26, "2xl": 36, display: 64 };
/// 文字。truncateで1行に切り詰める
export function Text(p: { size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "display"; weight?: 400 | 500 | 600 | 700; color?: Color; mono?: boolean; truncate?: boolean; children: JSX.Element }) {
  return (
    <span class={p.truncate ? "truncate" : undefined} style={{
      "font-size": px(sizes[p.size ?? "md"]), "line-height": p.size === "display" ? 1.12 : 1.4,
      "letter-spacing": p.size === "display" ? "-0.03em" : undefined, "font-weight": p.weight ?? 400,
      color: color(p.color ?? "text"), "font-variant-numeric": p.mono ? "tabular-nums" : undefined,
    }}>{p.children}</span>
  );
}
