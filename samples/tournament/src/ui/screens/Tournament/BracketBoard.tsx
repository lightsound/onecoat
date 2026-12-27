import { createMemo, createSignal, For, Show } from "solid-js";
import type { Side } from "../../types";
import { Button } from "../../parts/Button";
import { BOX, layoutSide, percent } from "./bracket-layout";
import { MatchBox } from "./MatchBox";
import type { Text } from "./Tournament.text";
import type { MatchCard } from "./Tournament.types";
const SIDES: Side[] = ["winners", "losers", "final"];
/** ドラッグで動かし、ボタンで拡大する台 */
export function BracketBoard(props: { t: Text; matches: MatchCard[]; onReportOpen: (matchId: string) => void }) {
  const [zoom, setZoom] = createSignal(1);
  const [at, setAt] = createSignal({ x: 0, y: 0 });
  let grab: { x: number; y: number } | null = null;
  const sides = createMemo(() => SIDES.map((side) => ({ side, layout: layoutSide(props.matches, side) })).filter((s) => s.layout.boxes.length));
  return (
    <section class="overflow-hidden rounded-box border border-line bg-panel">
      <div class="flex justify-end gap-1 border-b border-line p-2">
        <Button label={props.t.zoomOut} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>−</Button>
        <Button label={props.t.zoomReset} onClick={() => { setZoom(1); setAt({ x: 0, y: 0 }); }}>{percent(zoom())}</Button>
        <Button label={props.t.zoomIn} onClick={() => setZoom((z) => Math.min(2, z + 0.25))}>＋</Button>
      </div>
      <div class="h-[32rem] cursor-grab touch-none overflow-hidden active:cursor-grabbing"
        onPointerDown={(e) => { if ((e.target as Element).closest("button")) return; grab = { x: e.clientX - at().x, y: e.clientY - at().y }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (grab) setAt({ x: e.clientX - grab.x, y: e.clientY - grab.y }); }}
        onPointerUp={() => { grab = null; }} onPointerCancel={() => { grab = null; }}>
        <div class="flex w-max origin-top-left flex-col gap-8 p-6" style={{ transform: `translate(${at().x}px, ${at().y}px) scale(${zoom()})` }}>
          <For each={sides()} keyed={(s) => s.side}>{(s) => (
            <section aria-label={props.t.side[s().side]}>
              <h2 class="mb-2 text-sm font-semibold text-sub">{props.t.side[s().side]}</h2>
              <div class="relative" style={{ width: `${s().layout.width}px`, height: `${s().layout.height}px` }}>
                <svg aria-hidden="true" class="absolute inset-0 text-line" width={s().layout.width} height={s().layout.height} fill="none" stroke="currentColor" stroke-width="1.5">
                  <For each={s().layout.lines}>{(d) => <path d={d} />}</For>
                </svg>
                <For each={s().layout.boxes} keyed={(b) => b.match.id}>{(b) => (
                  <>
                    <Show when={b().match.order === 0 && s().side !== "final"}>
                      <span class="absolute top-0 text-xs text-sub" style={{ left: `${b().x}px` }}>{props.t.round(b().match.round)}</span>
                    </Show>
                    <div class="absolute" style={{ left: `${b().x}px`, top: `${b().y}px`, width: `${BOX.width}px`, height: `${BOX.height}px` }}>
                      <MatchBox t={props.t} match={b().match} onOpen={() => props.onReportOpen(b().match.id)} />
                    </div>
                  </>
                )}</For>
              </div>
            </section>
          )}</For>
        </div>
      </div>
    </section>
  );
}
