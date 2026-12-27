import { createSignal, onCleanup, onSettled, Show } from "solid-js";
import { makePainter, type Painter } from "@tool/stage/draw";
import { wheelTo, type Cam, type Cell } from "@tool/stage/plan";
/** キャンバス。中の描き方は stage/ が持つ（地図の部品と同じ扱い）。WebGPUもWebGLも使えないときは failed の文を出す */
export function Stage(props: { label: string; cells: readonly Cell[]; failed: string; onReady?: (name: string) => void }) {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [cam, setCam] = createSignal<Cam>({ x: 40, y: 40, z: 0.2 });
  const [painter, setPainter] = createSignal<Painter | null>(null);
  const [failed, setFailed] = createSignal(false);
  const draw = (c: Cam) => {
    painter()?.draw(props.cells, c);
  };
  const [watch, setWatch] = createSignal<ResizeObserver | null>(null);
  onCleanup(() => watch()?.disconnect());
  onSettled(() => {
    const el = canvas();
    if (!el) return;
    void makePainter(el).then((p) => {
      if (p.name === "none") {
        setFailed(true);
        props.onReady?.(`none ${p.why}`);
        return;
      }
      setPainter(() => p);
      // 最初の絵と、窓の大きさが変わったときの描き直し。
      // Linuxの窓（WebKitGTK、WebGL）では、大きさを変えたあとの最初の1回の絵が出なかった（2026-12-27）。次の2コマで続けて描く。
      // 描き方を替えたとき canvas は作り直されているので、絵が出ている物は painter に聞く
      const size = new ResizeObserver(() => {
        p.canvas.width = p.canvas.clientWidth;
        p.canvas.height = p.canvas.clientHeight;
        requestAnimationFrame(() => {
          draw(cam());
          requestAnimationFrame(() => draw(cam()));
        });
      });
      size.observe(p.canvas);
      setWatch(size);
      props.onReady?.(p.name);
    });
  });
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const c = wheelTo(cam(), e);
    setCam(c);
    draw(c);
  };
  return (
    <div class="relative h-full w-full" onWheel={wheel}>
      <canvas ref={setCanvas} aria-label={props.label} class="h-full w-full" />
      <Show when={failed()}>
        <p role="alert" class="absolute inset-0 grid place-items-center bg-page text-sub">
          {props.failed}
        </p>
      </Show>
    </div>
  );
}
