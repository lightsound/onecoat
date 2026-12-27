import { createEffect, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { makePainter, type Painter } from "@tool/stage/draw";
import { CELL, placeLive, wheelTo, type Cam, type Cell } from "@tool/stage/plan";
import { Frame } from "./Frame";
/** 本物の画面を入れる枠は、真ん中に近い順に、ここまで（2番） */
const LIVE = 24;
/** キャンバス。中の描き方は stage/ が持つ（地図の部品と同じ扱い）。WebGPUもWebGLも使えないときは failed の文を出す */
export function Stage(props: {
  label: string;
  cells: readonly Cell[];
  failed: string;
  /** 画面の名前から、映す住所。無ければ、四角だけを描く */
  frameOf?: (id: string) => string | null;
  onReady?: (name: string) => void;
}) {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [cam, setCam] = createSignal<Cam>({ x: 40, y: 40, z: 0.2 });
  const [painter, setPainter] = createSignal<Painter | null>(null);
  const [failed, setFailed] = createSignal(false);
  const [view, setView] = createSignal({ w: 0, h: 0 });
  const live = () =>
    placeLive(props.cells, cam(), view(), LIVE).flatMap((at) => {
      const src = props.frameOf?.(at.id);
      return src ? [{ ...at, src }] : [];
    });
  const draw = (c: Cam) => {
    painter()?.draw(props.cells, c);
  };
  // 今すぐ描き、次の2コマでも描く。
  // Linuxの窓（WebKitGTK、WebGL）では、1回だけ描いた絵が画面に出ないことがある（大きさを変えたあと、1回だけ動かしたあと。2026-12-27）
  const paint = () => {
    draw(cam());
    requestAnimationFrame(() => {
      draw(cam());
      requestAnimationFrame(() => draw(cam()));
    });
  };
  // 並べる画面が替わったら、描き直す（映すアプリが起きると、枚数が変わる）
  createEffect(
    () => props.cells,
    () => paint(),
  );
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
        setView({ w: p.canvas.clientWidth, h: p.canvas.clientHeight });
        paint();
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
    paint();
  };
  return (
    <div class="relative h-full w-full overflow-hidden" onWheel={wheel}>
      <canvas ref={setCanvas} aria-label={props.label} class="h-full w-full" />
      <For each={live()} keyed={(f) => f.id}>
        {(f) => <Frame src={f().src} title={f().id} x={f().left} y={f().top} z={cam().z} w={CELL.w} h={CELL.h} />}
      </For>
      <Show when={failed()}>
        <p role="alert" class="absolute inset-0 grid place-items-center bg-page text-sub">
          {props.failed}
        </p>
      </Show>
    </div>
  );
}
