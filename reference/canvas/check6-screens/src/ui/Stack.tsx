import type { JSX } from "@solidjs/web";
import { color, px } from "./types";
import type { Color, Space } from "./types";
const flex = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch", between: "space-between" } as const;
/// 中身を縦(col)か横(row)に並べる箱
export function Stack(p: { dir?: "row" | "col"; gap?: Space; pad?: Space; align?: "start" | "center" | "end" | "stretch"; justify?: "start" | "center" | "end" | "between"; grow?: boolean; w?: number; h?: number; bg?: Color; radius?: Space; children: JSX.Element }) {
  return (
    <div style={{
      display: "flex", "flex-direction": p.dir === "row" ? "row" : "column", gap: px(p.gap ?? 0), padding: px(p.pad ?? 0),
      "align-items": flex[p.align ?? (p.dir === "row" ? "center" : "stretch")], "justify-content": flex[p.justify ?? "start"],
      flex: p.grow ? "1 1 0" : "0 0 auto", "min-width": "0", "min-height": "0", width: px(p.w), height: px(p.h),
      background: color(p.bg), "border-radius": px(p.radius),
    }}>{p.children}</div>
  );
}
