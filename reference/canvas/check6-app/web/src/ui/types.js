export const color = (c) => c ? `var(--${c})` : undefined;
export const px = (n) => n === undefined ? undefined : `${n}px`;
export const random = (seed) => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
export function time(seconds) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
