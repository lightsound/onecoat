// 部品どうしで共有する型と小さな関数
export type Space = 0 | 4 | 8 | 12 | 16 | 24 | 32 | 40 | 48 | 64;
export type Color = "bg" | "surface" | "raised" | "text" | "muted" | "accent" | "onAccent" | "line";
export type IconName = "play" | "pause" | "previous" | "next" | "heart" | "volume" | "list" | "alert" | "music";
export type Track = { id: string; title: string; artist: string; seconds: number; seed: number };
export const color = (c?: Color) => (c ? `var(--${c})` : undefined);
export const px = (n?: number) => (n === undefined ? undefined : `${n}px`);
export const random = (seed: number) => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
/// 秒を 3:48 の形にする
export function time(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
