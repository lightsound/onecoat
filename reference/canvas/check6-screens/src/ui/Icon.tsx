import { color } from "./types";
import type { Color, IconName } from "./types";
const paths: Record<IconName, string> = {
  play: "M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z",
  pause: "M7 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z",
  previous: "M5 5h2.5v14H5zM19 5.8v12.4a.8.8 0 0 1-1.25.66L8.8 12.66a.8.8 0 0 1 0-1.32l8.95-6.2A.8.8 0 0 1 19 5.8z",
  next: "M16.5 5H19v14h-2.5zM5 5.8v12.4a.8.8 0 0 0 1.25.66l8.95-6.2a.8.8 0 0 0 0-1.32l-8.95-6.2A.8.8 0 0 0 5 5.8z",
  heart: "M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z",
  volume: "M4 9h3.5L12 5v14l-4.5-4H4zM15 8.5a5 5 0 0 1 0 7zM17 5.5a9 9 0 0 1 0 13l-1.2-1.2a7.3 7.3 0 0 0 0-10.6z",
  list: "M4 6h16v2H4zM4 11h16v2H4zM4 16h10v2H4z",
  alert: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 4h2v7h-2zm0 8.5h2v2h-2z",
  music: "M9 4.5 20 3v13.2A2.8 2.8 0 1 1 18 13.6V7.3L11 8.4v9.8A2.8 2.8 0 1 1 9 15.6z",
};
/// アイコンだけ
export function Icon(p: { name: IconName; size?: number; color?: Color }) {
  return <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ flex: "none", display: "block", color: color(p.color) }}><path d={paths[p.name]} /></svg>;
}
