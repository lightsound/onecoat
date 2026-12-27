import type { Element as View } from "solid-js";
import { Icon, type IconName } from "./Icon";
export function Button(props: { icon?: IconName; kind?: "main" | "plain"; children: View }) {
  return <button type="button" data-variant={props.kind ?? "plain"} class="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-button border border-line bg-panel px-2 text-sm font-semibold text-ink data-[variant=main]:border-accent data-[variant=main]:bg-accent data-[variant=main]:text-accent-ink">{props.icon ? <Icon name={props.icon} /> : null}{props.children}</button>;
}
