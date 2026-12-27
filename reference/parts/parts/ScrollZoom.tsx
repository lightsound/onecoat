import type { Element as View } from "solid-js";
import { createSignal, flush } from "solid-js";
import { IconButton } from "./IconButton";
import { percent, scrollZoom, spread } from "../lib/scroll-zoom";
/** 台より大きい中身を、ブラウザの普通のスクロールで動かす。大きさだけ scale で変える */
export function ScrollZoom(props: { label: string; area: { width: number; height: number }; text: { zoomIn: string; zoomOut: string; fit: string; zoom: (percent: number) => string }; children: View }) {
  let board!: ReturnType<typeof scrollZoom>;
  const [zoom, setZoom] = createSignal(1);
  return (
    <div class="relative">
      <div ref={(el) => { board = scrollZoom(el, { area: () => props.area, zoom, show: (to) => { setZoom(to); flush(); } }); }} role="region" aria-label={props.label} tabindex="0"
        class="h-136 cursor-grab touch-pan-x touch-pan-y scroll-p-6 overflow-auto rounded-box border border-line bg-panel outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent data-dragging:cursor-grabbing">
        <div class="h-(--spread-h) w-(--spread-w) overflow-clip" style={{ "--spread-w": spread(props.area, zoom()).width, "--spread-h": spread(props.area, zoom()).height }}><div class="w-max origin-top-left scale-(--zoom) p-6" style={{ "--zoom": String(zoom()) }}>{props.children}</div></div>
      </div>
      <div class="absolute right-3 bottom-3 flex gap-1">
        <IconButton label={props.text.zoomOut} onClick={() => board.zoomBy(0.8)}><span class="icon-[lucide--zoom-out]" /></IconButton>
        <IconButton label={props.text.fit} onClick={() => board.fit()}><span class="icon-[lucide--maximize]" /></IconButton>
        <IconButton label={props.text.zoomIn} onClick={() => board.zoomBy(1.25)}><span class="icon-[lucide--zoom-in]" /></IconButton>
      </div>
      <output class="sr-only">{props.text.zoom(percent(zoom()))}</output>
    </div>
  );
}
