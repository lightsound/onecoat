import { createSignal, onSettled } from "solid-js";
import { makePainter, type Painter } from "@tool/stage/draw";
import { wheelTo, type Cam, type Cell } from "@tool/stage/plan";
/** キャンバス。中の描き方は stage/ が持つ（地図の部品と同じ扱い） */
export function Stage(props: { label: string; cells: readonly Cell[]; onReady?: (name: string) => void }) {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [cam, setCam] = createSignal<Cam>({ x: 40, y: 40, z: 0.2 });
  const [painter, setPainter] = createSignal<Painter | null>(null);
  const draw = (c: Cam) => {
    const el = canvas();
    if (!el) return;
    el.width = el.clientWidth;
    el.height = el.clientHeight;
    painter()?.draw(props.cells, c);
  };
  onSettled(() => {
    const el = canvas();
    if (!el) return;
    void makePainter(el).then((p) => {
      setPainter(() => p);
      queueMicrotask(() => draw(cam()));
      props.onReady?.(p.name);
    });
  });
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const c = wheelTo(cam(), e);
    setCam(c);
    draw(c);
  };
  return <canvas ref={setCanvas} aria-label={props.label} class="h-full w-full" onWheel={wheel} />;
}
