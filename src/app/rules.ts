import type { Run } from "../../contract/page";
import type { Ask } from "../ui/types";
/** 枠の住所。枠ごとに名前を変える（同じ住所の画面どうしは、1枚が固まると一緒に固まる） */
export const frameUrl = (m: { port: number; secret: string } | null, id: string, path = "/"): string | null =>
  m && m.port > 0 && /^[a-z0-9]{1,20}$/.test(id) && path.startsWith("/") && !path.startsWith("//")
    ? `http://${id}-${m.secret}.localhost:${m.port}${path}`
    : null;
/** キャンバスに並べる画面。映すアプリがあれば、その道ごとに1枚。無ければ、場所だけの見本を40枚 */
export function toCells(paths: readonly string[] | null): { id: string; x: number; y: number; path: string }[] {
  const list = paths && paths.length > 0 ? paths : Array.from({ length: 40 }, () => "/");
  return list.map((path, i) => ({ id: `s${i}`, x: (i % 8) * 1400, y: Math.floor(i / 8) * 1000, path }));
}
/** 動いている仕事（考え中と確認中）の名前 */
export const running = (runs: readonly Run[]): string[] => runs.filter((r) => r.state === "thinking" || r.state === "checking").map((r) => r.id);
const made = new WeakMap<Run, Ask>();
/** 同じ記録からは、同じ物を返す（変わっていない行を、画面が作り直さないように） */
export const toAsk = (r: Run): Ask => {
  const had = made.get(r);
  if (had) return had;
  const ask: Ask = {
    id: r.id,
    asked: r.asked,
    state: r.state,
    said: r.said,
    screens: r.screens,
    ...(r.kept ? { kept: true } : {}),
    ...(r.unlooked ? { unlooked: true } : {}),
  };
  made.set(r, ask);
  return ask;
};
/** 指した画面のほかに並んでいる画面の道（同じ道は1つに。多くても8つ）。同じ部品を使う画面の見た目も確かめるために、本体へ渡す */
export const otherPaths = (cells: readonly { path: string }[], here: string): string[] =>
  [...new Set(cells.map((c) => c.path))].filter((p) => p !== here).slice(0, 8);
