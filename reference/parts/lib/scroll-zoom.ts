type Area = { width: number; height: number };
type Options = { area: () => Area; zoom: () => number; /** 画面に出し終えてから戻る */ show: (zoom: number) => void };
/** 表のまわりの空き */
export const EDGE = 24;
export const percent = (zoom: number) => Math.round(zoom * 100);
/** 大きさを変えたあとの、スクロールできる広さ */
export const spread = (area: Area, zoom: number) => ({ width: `${(area.width + EDGE * 2) * zoom}px`, height: `${(area.height + EDGE * 2) * zoom}px` });
/** ブラウザの普通のスクロールに、拡大（Ctrl＋ホイール、2本指）とマウスで引く動きを足す */
export function scrollZoom(frame: HTMLElement, { area, zoom, show }: Options) {
  let pinch: { gap: number; zoom: number } | null = null, held: { x: number; y: number } | null = null;
  /** 見ている点（x, y。無ければ真ん中）を動かさずに大きさを変える */
  const scale = (next: number, x?: number, y?: number) => {
    const box = frame.getBoundingClientRect(), px = x === undefined ? frame.clientWidth / 2 : x - box.left, py = y === undefined ? frame.clientHeight / 2 : y - box.top;
    const to = Math.min(2, Math.max(0.25, next)), k = to / zoom(), left = (frame.scrollLeft + px) * k - px, top = (frame.scrollTop + py) * k - py;
    show(to); frame.scrollTo(left, top);
  };
  frame.addEventListener("wheel", (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); scale(zoom() * Math.exp(-e.deltaY / 200), e.clientX, e.clientY); } }, { passive: false });
  frame.addEventListener("touchmove", (e) => {
    const [a, b] = e.touches;
    if (!a || !b) { pinch = null; return; }
    e.preventDefault();
    const gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    pinch ??= { gap, zoom: zoom() };
    scale((pinch.zoom * gap) / pinch.gap, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
  }, { passive: false });
  frame.addEventListener("touchend", () => { pinch = null; });
  // MacのSafariのトラックパッドは、2本指を開く動きをこの合図で送る
  let from = 1;
  frame.addEventListener("gesturestart", (e) => { e.preventDefault(); from = zoom(); });
  frame.addEventListener("gesturechange", (e) => { e.preventDefault(); const g = e as MouseEvent & { scale: number }; if (!pinch) scale(from * g.scale, g.clientX, g.clientY); });
  frame.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || (e.target as Element).closest("button, a, input")) return;
    e.preventDefault(); frame.focus({ preventScroll: true }); frame.setPointerCapture(e.pointerId);
    held = { x: e.clientX + frame.scrollLeft, y: e.clientY + frame.scrollTop }; frame.dataset["dragging"] = "";
  });
  frame.addEventListener("pointermove", (e) => { if (held) frame.scrollTo(held.x - e.clientX, held.y - e.clientY); });
  frame.addEventListener("lostpointercapture", () => { held = null; delete frame.dataset["dragging"]; });
  frame.addEventListener("focusin", (e) => { if (e.target !== frame) (e.target as Element).scrollIntoView({ block: "nearest", inline: "nearest" }); });
  return {
    zoomBy: (k: number) => scale(zoom() * k),
    fit: () => scale(Math.min(frame.clientWidth / (area().width + EDGE * 2), frame.clientHeight / (area().height + EDGE * 2))),
  };
}
