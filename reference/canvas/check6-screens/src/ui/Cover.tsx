import { createMemo } from "solid-js";
import { px, random } from "./types";
import type { Space } from "./types";
const palettes = [["art1", "art2", "art3", "accent"], ["art4", "art1", "art2", "art3"], ["art2", "accent", "art1", "art3"], ["art3", "art1", "accent", "art4"]] as const;
/// 曲ごとに変わる幾何学模様のカバー画像。seedで絵が決まる
export function Cover(p: { seed: number; w: number; h: number; radius?: Space; label?: string }) {
  const art = createMemo(() => {
    const r = random(p.seed * 7919), palette = palettes[p.seed % palettes.length]!;
    const cx = 175 + r() * 50, cy = 150 + r() * 50;
    const gap = 22 + r() * 8;
    const bands = Array.from({ length: 4 }, (_, i) => ({ y: cy + 18 + i * gap, height: 5 + i * 3 }));
    return { palette, cx, cy, bands };
  });
  const fill = (i: number) => `var(--${art().palette[i]})`;
  return (
    <svg width={p.w} height={p.h} viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role={p.label ? "img" : undefined} aria-label={p.label} aria-hidden={p.label ? undefined : "true"} style={{ "border-radius": px(p.radius), flex: "none", display: "block", background: fill(0) }}>
      <circle cx={art().cx} cy={art().cy} r="170" fill="none" stroke={fill(2)} stroke-opacity=".25" stroke-width="1.5" />
      <circle cx={art().cx} cy={art().cy} r="138" fill="none" stroke={fill(2)} stroke-opacity=".45" stroke-width="1.5" />
      <circle cx={art().cx} cy={art().cy} r="104" fill={fill(1)} />
      <path d={`M${art().cx - 104} ${art().cy}a104 104 0 0 0 208 0z`} fill={fill(3)} />
      {art().bands.map((b) => <rect x={art().cx - 105} y={b.y} width="210" height={b.height} fill={fill(0)} />)}
      <rect x="0" y="352" width="400" height="48" fill={fill(2)} />
      <rect x="0" y="336" width="400" height="8" fill={fill(2)} fill-opacity=".5" />
    </svg>
  );
}
