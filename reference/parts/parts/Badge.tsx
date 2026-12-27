import type { Element as View } from "solid-js";
export function Badge(props: { tone: "quiet" | "live" | "done"; children: View }) {
  return <span data-variant={props.tone} class="shrink-0 text-xs font-medium text-sub data-[variant=done]:text-accent data-[variant=live]:text-live">{props.children}</span>;
}
