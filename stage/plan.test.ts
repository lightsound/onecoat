import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { pickLive, placeLive, zoomAt } from "./plan";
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
