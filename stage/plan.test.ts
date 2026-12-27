import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { around, assignSlots, farOf, hitFrame, pickLive, placeLive, placeSlots, predictStop, track, zoomAt, type Step } from "./plan";
const n = (min: number, max: number) => fc.double({ min, max, noNaN: true });
test("拡大しても、指した点は動かない", () => {
  fc.assert(
    fc.property(n(-5000, 5000), n(-5000, 5000), n(0.05, 2), n(0, 1500), n(0, 900), n(0.5, 2), (x, y, z, px, py, by) => {
      const a = { x, y, z },
        b = zoomAt(a, px, py, by);
      expect((px - b.x) / b.z).toBeCloseTo((px - a.x) / a.z, 3);
    }),
  );
});
test("見えていない画面は選ばない", () => {
  expect(
    pickLive(
      [
        { id: "in", x: 0, y: 0 },
        { id: "out", x: 9000, y: 0 },
      ],
      { x: 0, y: 0, z: 1 },
      { w: 1500, h: 900 },
      24,
    ),
  ).toEqual(["in"]);
});
test("本物で見せる画面の位置は、カメラの移動と拡大に合わせる。枚数は上限まで", () => {
  const cells = Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, x: (i % 8) * 1400, y: Math.floor(i / 8) * 1000 }));
  const at = placeLive(cells, { x: 40, y: 40, z: 0.2 }, { w: 1200, h: 800 }, 24);
  expect(at[0]).toEqual({ id: "s0", left: 40, top: 40 });
  expect(at.find((a) => a.id === "s1")).toEqual({ id: "s1", left: 320, top: 40 });
  expect(at.length).toBeLessThanOrEqual(24);
  expect(placeLive(cells, { x: 40, y: 40, z: 0.2 }, { w: 1200, h: 800 }, 3)).toHaveLength(3);
  expect(placeLive(cells, { x: 40, y: 40, z: 0.2 }, { w: 0, h: 0 }, 24)).toHaveLength(0);
});
const grid = Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, x: (i % 8) * 1400, y: Math.floor(i / 8) * 1000 }));
const win = { w: 1200, h: 800 };
test("枠の使い回し: 映している画面の枠は動かさず、1回に替えるのは決めた枚数まで", () => {
  const cam = { x: 40, y: 40, z: 0.2 };
  const far = farOf(grid, cam, win);
  const want = around(grid, cam, win, 0.15);
  const first = assignSlots([], want, 24, 2, far);
  expect(first).toHaveLength(2);
  expect(first).toEqual(want.slice(0, 2));
  let slots = first;
  for (let i = 0; i < 20; i++) slots = assignSlots(slots, want, 24, 2, far);
  // 全部そろったら、もう変わらない（同じ並びをそのまま返す）
  expect(new Set(slots)).toEqual(new Set(want.slice(0, 24)));
  expect(slots.slice(0, 2)).toEqual([...first]);
  expect(assignSlots(slots, want, 24, 2, far)).toBe(slots);
});
test("枠の使い回し: 見えなくなった画面の枠は、ほかの画面が要るまで持つ。空きが無ければ、いちばん遠い枠から使う", () => {
  const far = (id: string) => Number(id.slice(1));
  // 枠は3枚まで。a1 a2 a3 を映している
  const had = ["a1", "a2", "a3"];
  // a2 だけが欲しい: 何も替えない（a1 と a3 の枠は、そのまま持つ）
  expect(assignSlots(had, ["a2"], 3, 2, far)).toBe(had);
  // a2 と a9 が欲しい: 欲しくない物のうち、いちばん遠い a3 の枠を使う。枠の番号は変わらない
  expect(assignSlots(had, ["a2", "a9"], 3, 2, far)).toEqual(["a1", "a2", "a9"]);
  // 欲しい物だけで枠が埋まっていたら、何も替えない
  expect(assignSlots(had, ["a1", "a2", "a3", "a9"], 3, 2, far)).toBe(had);
  // 空いた枠（null）があれば、先に使う
  expect(assignSlots(["a1", null, "a3"], ["a9"], 3, 2, far)).toEqual(["a1", "a9", "a3"]);
});
test("枠の使い回し: 何をしても、同じ画面を2枚の枠に入れない。枠は上限を超えない", () => {
  fc.assert(
    fc.property(
      fc.array(fc.tuple(n(-9000, 2000), n(-5000, 1000), n(0.05, 1.5)), { minLength: 1, maxLength: 30 }),
      fc.integer({ min: 1, max: 6 }),
      (cams, cap) => {
        let slots: readonly (string | null)[] = [];
        for (const [x, y, z] of cams) {
          const cam = { x, y, z };
          slots = assignSlots(slots, around(grid, cam, win, 0.15), cap, 2, farOf(grid, cam, win));
          const used = slots.filter((s) => s !== null);
          expect(new Set(used).size).toBe(used.length);
          expect(slots.length).toBeLessThanOrEqual(cap);
        }
      },
    ),
  );
});
test("枠の位置は、枠の番号ごとに、カメラに合わせる", () => {
  expect(placeSlots(["s1", null, "s0"], grid, { x: 40, y: 40, z: 0.2 })).toEqual([
    { slot: 0, id: "s1", left: 320, top: 40 },
    { slot: 2, id: "s0", left: 40, top: 40 },
  ]);
});
test("止まる場所の予測: だんだん遅くなる移動なら、今より先の、止まる場所を答える", () => {
  // 速さが 0.9 倍ずつ落ちる横の移動（16ミリ秒ごと）。本当に止まる場所は、足し合わせで分かる
  let x = 0,
    v = 40,
    trail: Step[] = [];
  for (let i = 0; i < 9; i++) {
    x -= v;
    v *= 0.9;
    trail = track(trail, i * 16, { x, y: 0, z: 0.3 });
  }
  const end = x - (v * 1) / (1 - 0.9);
  const g = predictStop(trail, { x, y: 0, z: 0.3 }, win);
  expect(g).not.toBeNull();
  expect(g?.z).toBe(0.3);
  expect(g?.y).toBeCloseTo(0, 6);
  // 今の場所より先で、本当に止まる場所から窓の半分より近い
  expect(g?.x ?? 0).toBeLessThan(x);
  expect(Math.abs((g?.x ?? 0) - end)).toBeLessThan(win.w / 2);
});
test("止まる場所の予測: 同じ速さで動いている間と、足あとが少ない間は、答えない", () => {
  let trail: Step[] = [];
  for (let i = 0; i < 9; i++) trail = track(trail, i * 16, { x: -40 * i, y: 0, z: 0.3 });
  expect(predictStop(trail, { x: -320, y: 0, z: 0.3 }, win)).toBeNull();
  expect(predictStop(trail.slice(0, 3), { x: -80, y: 0, z: 0.3 }, win)).toBeNull();
});
test("足あとは、0.17秒より古い物を捨てる", () => {
  let trail: Step[] = [];
  for (let i = 0; i < 40; i++) trail = track(trail, i * 16, { x: i, y: 0, z: 1 });
  expect((trail.at(-1)?.t ?? 0) - (trail[0]?.t ?? 0)).toBeLessThanOrEqual(170);
  expect(trail.length).toBeGreaterThan(6);
});
test("押した点が、どの枠の、中のどこかを答える。枠の外なら、どれでもない", () => {
  const frames = [
    { slot: 0, left: 40, top: 40 },
    { slot: 1, left: 40, top: 240 },
  ];
  // 5分の1に縮めた枠（240×160）。左上から 5, 10 の点は、枠の中では 25, 50
  expect(hitFrame(frames, 0.2, 45, 50)).toEqual({ frame: frames[0]!, x: 25, y: 50 });
  expect(hitFrame(frames, 0.2, 45, 250)?.frame.slot).toBe(1);
  expect(hitFrame(frames, 0.2, 45, 220)).toBeNull();
  expect(hitFrame(frames, 0.2, 290, 50)).toBeNull();
});
