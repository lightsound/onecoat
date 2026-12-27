import type { Element as View } from "solid-js";
/** 小さな窓いっぱいに、ひとことの様子と、その下の操作を真ん中に並べる（止めるボタンの窓） */
export function Notice(props: { label: string; note: string; children: View }) {
  return (
    <main aria-label={props.label} class="grid h-screen place-content-center justify-items-center gap-2 bg-page p-3 text-ink">
      <p role="status" class="text-sm text-sub">
        {props.note}
      </p>
      {props.children}
    </main>
  );
}
