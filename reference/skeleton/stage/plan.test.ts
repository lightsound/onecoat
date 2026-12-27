import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { pickLive, zoomAt } from "./plan";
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
