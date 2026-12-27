import type { Element as View } from "solid-js";
export function Badge(props: { tone: "quiet" | "live" | "done"; children: View }) {
  return <span class={["shrink-0 text-xs font-medium", { "text-sub": props.tone === "quiet", "text-live": props.tone === "live", "text-accent": props.tone === "done" }]}>{props.children}</span>;
}
