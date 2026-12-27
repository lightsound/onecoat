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

// ---- 枠の使い回し（2番）。枠（スロット）は最大 cap 枚。見えなくなった画面の枠は、ほかの画面が要るまでそのまま持つ ----
/** カメラが cam のときに、窓の近く（margin は窓の大きさの何倍まで外を含めるか）にある画面を、真ん中に近い順に */
export function around(cells: readonly Cell[], cam: Cam, view: { w: number; h: number }, margin: number): string[] {
  if (view.w <= 0 || view.h <= 0) return [];
  const w = CELL.w * cam.z,
    h = CELL.h * cam.z;
  return cells
    .map((c) => ({ id: c.id, l: c.x * cam.z + cam.x, t: c.y * cam.z + cam.y }))
    .filter((c) => c.l + w > -view.w * margin && c.l < view.w * (1 + margin) && c.t + h > -view.h * margin && c.t < view.h * (1 + margin))
    .map((c) => ({
      id: c.id,
      seen: c.l + w > 0 && c.l < view.w && c.t + h > 0 && c.t < view.h,
      d: Math.hypot(c.l + w / 2 - view.w / 2, c.t + h / 2 - view.h / 2),
    }))
    .sort((a, b) => Number(b.seen) - Number(a.seen) || a.d - b.d)
    .map((c) => c.id);
}
/** 画面の真ん中が、窓の真ん中からどれだけ遠いか */
export function farOf(cells: readonly Cell[], cam: Cam, view: { w: number; h: number }): (id: string) => number {
  const by = new Map(cells.map((c) => [c.id, c]));
  return (id) => {
    const c = by.get(id);
    return c ? Math.hypot(cam.x + (c.x + CELL.w / 2) * cam.z - view.w / 2, cam.y + (c.y + CELL.h / 2) * cam.z - view.h / 2) : Infinity;
  };
}
/**
 * 欲しい画面の並び（近い順）に合わせて、枠を最大 changes 枚だけ入れ替える。
 * 欲しい画面をもう映している枠は、そのまま。空きが無ければ、欲しくない画面のうち、いちばん遠い枠を使う。
 * 返すのは「枠の番号 → 映す画面」。同じなら、元の並びをそのまま返す。
 */
export function assignSlots(
  slots: readonly (string | null)[],
  want: readonly string[],
  cap: number,
  changes: number,
  far: (id: string) => number,
): readonly (string | null)[] {
  const keep = new Set(want.slice(0, cap));
  const next = [...slots];
  let left = changes;
  for (const id of want.slice(0, cap)) {
    if (left <= 0) break;
    if (next.includes(id)) continue;
    const empty = next.indexOf(null);
    if (empty >= 0) next[empty] = id;
    else if (next.length < cap) next.push(id);
    else {
      const spare = next
        .map((had, i) => ({ i, had }))
        .filter((s) => s.had !== null && !keep.has(s.had))
        .sort((a, b) => far(b.had ?? "") - far(a.had ?? ""))[0];
      if (!spare) break;
      next[spare.i] = id;
    }
    left--;
  }
  return next.length === slots.length && next.every((id, i) => id === slots[i]) ? slots : next;
}
/** 枠ごとの、窓の中での左上の位置。枠の番号は変わらない（枠を作り直さないため） */
export function placeSlots(slots: readonly (string | null)[], cells: readonly Cell[], cam: Cam): { slot: number; id: string; left: number; top: number }[] {
  const by = new Map(cells.map((c) => [c.id, c]));
  return slots.flatMap((id, slot) => {
    const c = id === null ? undefined : by.get(id);
    return c && id !== null ? [{ slot, id, left: c.x * cam.z + cam.x, top: c.y * cam.z + cam.y }] : [];
  });
}
/** 窓の中の点 (px, py) が、どの枠の、中のどこに当たるか。枠の中の場所は、枠の元の大きさで数える。どの枠でもなければ null */
export function hitFrame<F extends { left: number; top: number }>(
  frames: readonly F[],
  z: number,
  px: number,
  py: number,
): { frame: F; x: number; y: number } | null {
  for (const frame of frames) {
    const x = (px - frame.left) / z;
    const y = (py - frame.top) / z;
    if (x >= 0 && y >= 0 && x < CELL.w && y < CELL.h) return { frame, x, y };
  }
  return null;
}

// ---- 止まる場所の予測（2番）。手本は reference/canvas/check6-app/web/canvas.html ----
/** 最後に動いた時刻 moved から、止まったと見なせるだけ（0.12秒）たったか */
export const isStill = (moved: number, now: number): boolean => now - moved >= 120;
/** カメラの足あと。z は倍率の対数 */
export type Step = { t: number; x: number; y: number; z: number };
/** 足あとに今の位置を足し、0.17秒より古い物を捨てる */
export function track(trail: readonly Step[], now: number, cam: Cam): Step[] {
  const next = [...trail, { t: now, x: cam.x, y: cam.y, z: Math.log(cam.z) }];
  while (next.length > 2 && now - (next[0]?.t ?? now) > 170) next.shift();
  return next;
}
/**
 * 直近の動きの速さを見て、落ち始めていたら「この減り方のまま進むと、どこで止まるか」を答える。
 * まだ分からないとき、遠すぎるときは null。
 */
export function predictStop(trail: readonly Step[], cam: Cam, view: { w: number; h: number }): Cam | null {
  const k = trail.length;
  const a = trail[0],
    m = trail[k >> 1],
    b = trail[k - 1];
  if (k < 6 || !a || !m || !b) return null;
  const d1 = m.t - a.t,
    d2 = b.t - m.t;
  if (d1 < 20 || d2 < 20) return null;
  const zooming = Math.abs(b.z - a.z) > 0.002;
  // 拡大縮小は倍率の対数で、移動は画面上の距離で見る
  const v1 = zooming ? (m.z - a.z) / d1 : Math.hypot(m.x - a.x, m.y - a.y) / d1,
    v2 = zooming ? (b.z - m.z) / d2 : Math.hypot(b.x - m.x, b.y - m.y) / d2;
  if (!zooming && v2 < 0.12 && v2 <= v1) return { ...cam }; // もうほとんど止まっている
  if (Math.abs(v2) < 1e-6 || v2 / v1 <= 0 || v2 / v1 > 0.93) return null; // まだ落ち始めていない
  const tau = (d1 + d2) / 2 / Math.log(v1 / v2),
    vNow = v2 * Math.exp(-d2 / 2 / tau);
  if (tau > 900 || (!zooming && Math.abs(vNow) * tau > view.w * 1.2)) return null; // 遠すぎる予測は使わない
  if (zooming) {
    const z = Math.min(2, Math.max(0.02, Math.exp(b.z + vNow * tau * 0.65))),
      r = z / cam.z,
      dz = Math.exp(b.z - a.z) - 1;
    // 動かない1点（指の位置）を割り出して、そこを中心に広げる
    const fx = Math.abs(dz) > 1e-4 ? (a.x * Math.exp(b.z - a.z) - b.x) / dz : view.w / 2,
      fy = Math.abs(dz) > 1e-4 ? (a.y * Math.exp(b.z - a.z) - b.y) / dz : view.h / 2;
    return { x: fx - (fx - cam.x) * r, y: fy - (fy - cam.y) * r, z };
  }
  const len = Math.hypot(b.x - m.x, b.y - m.y) || 1,
    go = vNow * tau;
  return { x: cam.x + ((b.x - m.x) / len) * go, y: cam.y + ((b.y - m.y) / len) * go, z: cam.z };
}
