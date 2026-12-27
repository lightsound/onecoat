import type { Element as View } from "solid-js";
export function Card(props: { children: View }) { return <section class="flex flex-col gap-3 rounded-box border border-line bg-panel p-4 text-ink shadow-box">{props.children}</section>; }
