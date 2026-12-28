import { createEffect, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { makePainter, type Painter } from "@tool/stage/draw";
import { around, assignSlots, CELL, farOf, hitFrame, isStill, placeSlots, predictStop, track, wheelTo, type Cam, type Cell, type Step } from "@tool/stage/plan";
import { Frame } from "./Frame";
/** 本物の画面を入れる枠は、真ん中に近い順に、ここまで（2番） */
const LIVE = 24;
/** 画面を映すときの、キャンバスの受け口。キャンバスを載せる画面（作業机）も、同じ受け口をそのまま持つ */
export type Mirrored = {
  /** 枠の番号と画面の名前から、映す住所。無ければ、四角だけを描く。枠は使い回すので、住所の名前は枠の番号で決める */
  frameOf?: (slot: number, id: string) => string | null;
  onReady?: (name: string) => void;
  /** ツールが書いたファイルの、今の指紋。届くたびに全部の枠へ伝え、古いコードのままの枠は自分で開き直す（15番） */
  fresh?: { file: string; print: string } | null;
  /** 今の指紋を、出している枠へ伝えた。frames は、その枠の中の窓（映ったかを確かめるために使う） */
  onFresh?: (frames: Window[], fresh: { file: string; print: string }) => void;
  /** 枠の上を押した。frame は、その枠の中の窓。x と y は、枠の中の場所。枠の無い所を押したら null */
  onPoint?: (hit: { id: string; frame: Window; x: number; y: number } | null) => void;
};
/** キャンバス。中の描き方は stage/ が持つ（地図の部品と同じ扱い）。WebGPUもWebGLも使えないときは failed の文を出す。映す物を読めなかったときは lost の文を出す */
export function Stage(props: { label: string; cells: readonly Cell[]; failed: string; lost?: string | null } & Mirrored) {
  // 枠の番号 → 枠そのもの（押した所を、枠の中へ伝えるため）
  const frames = new Map<number, HTMLIFrameElement>();
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [cam, setCam] = createSignal<Cam>({ x: 40, y: 40, z: 0.2 });
  const [painter, setPainter] = createSignal<Painter | null>(null);
  const [failed, setFailed] = createSignal(false);
  const [view, setView] = createSignal({ w: 0, h: 0 });
  // 枠の番号 → 映す画面。見えなくなった画面の枠は、ほかの画面が要るまで持つ（戻ったとき、読み直さない）
  const [slots, setSlots] = createSignal<readonly (string | null)[]>([]);
  const live = () =>
    placeSlots(slots(), props.cells, cam()).flatMap((at) => {
      const src = props.frameOf?.(at.slot, at.id);
      return src ? [{ ...at, src }] : [];
    });
  // 今の枠の割り当て、カメラの足あと、止まるのを待つ時計。絵には出さない物なので、普通の値で持つ
  // 時刻は、ホイールの知らせと、コマごとの知らせに付いて来る物を使う（同じ始まりから数えた時刻）
  const move: { slots: readonly (string | null)[]; trail: Step[]; at: number; waiting: boolean } = { slots: [], trail: [], at: 0, waiting: false };
  /** カメラが at のときに要る画面へ、枠を2枚まで入れ替える。替えたら true */
  const settle = (at: Cam, now: Cam, margin: number): boolean => {
    const next = assignSlots(move.slots, around(props.cells, at, view(), margin), LIVE, farOf(props.cells, now, view()));
    if (next === move.slots) return false;
    move.slots = next;
    setSlots(next);
    return true;
  };
  /** 止まっている間、今の場所に要る画面がそろうまで、1コマに2枚ずつ入れ替える */
  const settleAll = () => {
    if (settle(cam(), cam(), 0.15)) requestAnimationFrame(settleAll);
  };
  /** 最後に動いてから少したつのを、コマごとに待つ。たったら、今の場所に合わせる */
  const whenStill = (t: number) => {
    if (!isStill(move.at, t)) {
      requestAnimationFrame(whenStill);
      return;
    }
    move.waiting = false;
    settleAll();
  };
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
  createEffect(
    () => props.fresh,
    (fresh) => {
      if (!fresh) return;
      const told = [...frames.values()].flatMap((el) => (el.contentWindow ? [el.contentWindow] : []));
      for (const w of told) w.postMessage({ t: "code", file: fresh.file, print: fresh.print }, "*");
      props.onFresh?.(told, fresh);
    },
  );
  // 並べる画面が替わったら、描き直す（映すアプリが起きると、枚数が変わる）
  createEffect(
    () => props.cells,
    () => paint(),
  );
  // 並べる画面か、窓の大きさが替わったら、枠を割り当て直す
  createEffect(
    () => [props.cells, view()] as const,
    () => settleAll(),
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
        setView(p.resize());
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
    // 動いている間は、止まる場所を予測して、そこに要る画面を先に用意する。止まったら、今の場所に合わせる
    move.at = e.timeStamp;
    move.trail = track(move.trail, e.timeStamp, c);
    const stop = predictStop(move.trail, c, view());
    if (stop) settle(stop, c, 0);
    if (!move.waiting) {
      move.waiting = true;
      requestAnimationFrame(whenStill);
    }
  };
  const click = (e: MouseEvent) => {
    const hit = hitFrame(live(), cam().z, e.offsetX, e.offsetY);
    const frame = hit && frames.get(hit.frame.slot)?.contentWindow;
    props.onPoint?.(hit && frame ? { id: hit.frame.id, frame, x: hit.x, y: hit.y } : null);
  };
  return (
    <div class="relative h-full w-full overflow-hidden" onWheel={wheel} onClick={click}>
      <canvas ref={setCanvas} aria-label={props.label} class="h-full w-full" />
      <For each={live()} keyed={(f) => f.slot}>
        {(f) => <Frame ref={(el) => frames.set(f().slot, el)} src={f().src} title={f().id} x={f().left} y={f().top} z={cam().z} w={CELL.w} h={CELL.h} />}
      </For>
      <Show when={failed() ? props.failed : props.lost}>
        {(why) => (
          <p role="alert" class="absolute inset-0 grid place-items-center bg-page text-sub">
            {why()}
          </p>
        )}
      </Show>
    </div>
  );
}
