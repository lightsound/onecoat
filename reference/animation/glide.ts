// 並べ替え・追加・削除・移動を滑らかにする小さな道具。動きの値はCSS変数から読む。
import { createEffect, onCleanup } from "solid-js";
type Box = { r: DOMRect; el: HTMLElement; parent: Element };
export function createGlide(root: () => HTMLElement | undefined, changes: () => unknown) {
  let before = new Map<string, Box>();
  const items = () => [...(root()?.querySelectorAll<HTMLElement>("[data-glide]") ?? [])].filter((e) => !e.inert);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  createEffect(
    () => { changes(); before = new Map(items().map((el) => [el.dataset.glide!, { r: el.getBoundingClientRect(), el, parent: el.parentElement! }])); },
    () => {
      const host = root(); if (!host || !before.size || reduced()) return;
      const css = getComputedStyle(host); const ms = (v: string, d: number) => (v ? parseFloat(v) * (/ms\s*$/.test(v) ? 1 : 1000) : d);
      const timing = { duration: ms(css.getPropertyValue("--duration-base"), 300), easing: css.getPropertyValue("--ease-out").trim() || "ease-out" };
      const now = items();
      for (const el of now) for (const a of el.getAnimations()) if (a.id === "glide") a.cancel();
      const after = now.map((el) => el.getBoundingClientRect());
      now.forEach((el, i) => {
        const was = before.get(el.dataset.glide!); const r = after[i]!;
        if (!was) return void el.animate({ opacity: [0, 1], scale: [0.96, 1] }, { ...timing, id: "glide" });
        const sx = was.r.width / r.width, sy = was.r.height / r.height; const x = was.r.x - r.x + (was.r.width - r.width) / 2, y = was.r.y - r.y + (was.r.height - r.height) / 2;
        if (Math.abs(x) + Math.abs(y) < 0.5 && Math.abs(sx - 1) + Math.abs(sy - 1) < 0.01) return;
        el.animate({ transform: [`translate(${x}px,${y}px) scale(${sx},${sy})`, "none"] }, { ...timing, id: "glide" });
      });
      const keep = new Set(now.map((e) => e.dataset.glide));
      for (const [key, { r, el, parent }] of before) {
        if (keep.has(key) || el.isConnected || !parent.isConnected) continue;
        const p = parent.getBoundingClientRect();
        el.inert = true; Object.assign(el.style, { position: "absolute", left: `${r.x - p.x}px`, top: `${r.y - p.y}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0" });
        parent.append(el); el.animate({ opacity: [1, 0], scale: [1, 0.96] }, { ...timing, id: "glide" }).finished.finally(() => el.remove());
      }
    },
  );
}
