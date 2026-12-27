import type { Element as View } from "solid-js";
export function Panel(props: { children: View }) {
  return <aside class="min-h-0 border-l border-line bg-page text-ink">{props.children}</aside>;
}
