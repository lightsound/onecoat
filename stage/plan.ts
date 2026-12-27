// どの画面を本物で見せるか。計算だけ（DOMもGPUも知らない）
export type Cam = { x: number; y: number; z: number };
export type Cell = { id: string; x: number; y: number };
export const CELL = { w: 1200, h: 800 };
/** 画面の真ん中に近い順に、見えている物を limit 枚まで */
export function pickLive(cells: readonly Cell[], cam: Cam, view: { w: number; h: number }, limit: number): string[] {
  const seen = cells
    .map((c) => ({ id: c.id, l: c.x * cam.z + cam.x, t: c.y * cam.z + cam.y }))
    .filter((c) => c.l < view.w && c.t < view.h && c.l + CELL.w * cam.z > 0 && c.t + CELL.h * cam.z > 0);
  const far = (c: { l: number; t: number }) => Math.hypot(c.l + (CELL.w * cam.z) / 2 - view.w / 2, c.t + (CELL.h * cam.z) / 2 - view.h / 2);
  return seen
    .sort((a, b) => far(a) - far(b))
    .slice(0, limit)
    .map((c) => c.id);
}
/** 本物で見せる画面の、窓の中での左上の位置。順番は cells のまま（枠を作り直さないため） */
export function placeLive(cells: readonly Cell[], cam: Cam, view: { w: number; h: number }, limit: number): { id: string; left: number; top: number }[] {
  const ids = new Set(pickLive(cells, cam, view, limit));
  return cells.filter((c) => ids.has(c.id)).map((c) => ({ id: c.id, left: c.x * cam.z + cam.x, top: c.y * cam.z + cam.y }));
}
/** 指した点を動かさずに拡大する */
export function zoomAt(cam: Cam, px: number, py: number, by: number): Cam {
  const z = Math.min(4, Math.max(0.02, cam.z * by));
  return { x: px - ((px - cam.x) * z) / cam.z, y: py - ((py - cam.y) * z) / cam.z, z };
}
/** ホイールは移動、つまむ動き（ctrlKeyつきで届く）は拡大 */
export const wheelTo = (cam: Cam, e: { ctrlKey: boolean; offsetX: number; offsetY: number; deltaX: number; deltaY: number }): Cam =>
  e.ctrlKey ? zoomAt(cam, e.offsetX, e.offsetY, Math.exp(-e.deltaY / 200)) : { ...cam, x: cam.x - e.deltaX, y: cam.y - e.deltaY };
