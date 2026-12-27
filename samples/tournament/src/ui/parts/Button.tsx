import { Button as Base } from "@ui-sdk/solid/button";
import type { Element as View } from "solid-js";
export function Button(props: { children: View; onClick?: () => void; kind?: "main" | "plain"; type?: "button" | "submit"; label?: string; disabled?: boolean }) {
  return (
    <Base type={props.type ?? "button"} aria-label={props.label} disabled={props.disabled} onClick={() => props.onClick?.()}
      class={["min-h-9 rounded-box px-3 text-sm font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50",
        props.kind === "main" ? "bg-accent text-accent-ink" : "border border-line bg-panel text-ink"]}>
      {props.children}
    </Base>
  );
}
