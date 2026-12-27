import type { Element as View } from "solid-js";
import { Show } from "solid-js";
/** 読み込み中、空、失敗のとき、画面の真ん中に出す知らせ */
export function Notice(props: { title: string; hint?: string; children?: View }) {
  return (
    <div role="status" class="flex flex-col items-center gap-2 px-4 py-20 text-center">
      <p class="text-lg font-semibold text-ink">{props.title}</p>
      <Show when={props.hint}><p class="text-sm text-sub">{props.hint}</p></Show>
      {props.children}
    </div>
  );
}
