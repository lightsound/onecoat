import type { Element as View } from "solid-js";
export function TabName(props: { children: View }) {
  return <span class="rounded-box px-3 py-1 text-sm text-sub in-data-selected:bg-soft in-data-selected:text-ink">{props.children}</span>;
}
