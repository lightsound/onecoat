import { createMemo } from "solid-js";
import { px, random, time } from "./types";
import "./Waveform.css";
/// 音の波形と再生位置。押した位置の秒数を onSeek で伝える
export function Waveform(p: { seed: number; seconds: number; position: number; h?: number; onSeek?: (seconds: number) => void }) {
  const count = 96;
  const peaks = createMemo(() => {
    const r = random(p.seed * 31);
    return Array.from({ length: count }, (_, i) => 10 + 86 * (0.35 + 0.65 * Math.abs(Math.sin(i / 7.5) * Math.cos(i / 23))) * (0.45 + 0.55 * r()));
  });
  const bars = (played: boolean) => peaks().map((k, i) => (((i + 0.5) / count <= p.position / p.seconds) === played ? `M${i * 10 + 5} ${50 - k / 2}v${k}` : "")).join("");
  return (
    <div class="wave" style={{ height: px(p.h ?? 96) }}>
      <svg viewBox={`0 0 ${count * 10} 100`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
        <path d={bars(false)} stroke="var(--line)" stroke-width="5" />
        <path d={bars(true)} stroke="var(--accent)" stroke-width="5" />
      </svg>
      <input type="range" aria-label="再生位置" aria-valuetext={`${time(p.position)} / ${time(p.seconds)}`} min="0" max={p.seconds} value={p.position} onInput={(e) => p.onSeek?.(e.currentTarget.valueAsNumber)} />
    </div>
  );
}
