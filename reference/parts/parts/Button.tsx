import { Button as Base } from "@ui-sdk/solid/button";
import type { Element as View } from "solid-js";
export function Button(props: { children: View; onClick?: () => void; kind?: "main" | "plain"; type?: "button" | "submit"; label?: string; disabled?: boolean }) {
  return (
    <Base type={props.type ?? "button"} aria-label={props.label} disabled={props.disabled} onClick={() => props.onClick?.()}
      data-variant={props.kind ?? "plain"}
      class="min-h-9 rounded-box border border-line bg-panel px-3 text-sm font-medium text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 data-[variant=main]:border-accent data-[variant=main]:bg-accent data-[variant=main]:text-accent-ink">
      {props.children}
    </Base>
  );
}
