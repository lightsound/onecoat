import { Button as Base } from "@ui-sdk/solid/button";
import type { Element as View } from "solid-js";
export function Button(props: { children: View; onClick?: () => void; kind?: "main" | "plain"; type?: "button" | "submit"; disabled?: boolean }) {
  return (
    <Base
      type={props.type ?? "button"}
      disabled={props.disabled}
      onClick={() => props.onClick?.()}
      data-kind={props.kind ?? "plain"}
      class="min-h-8 rounded-box border border-line bg-panel px-3 text-sm font-medium text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 data-[kind=main]:border-accent data-[kind=main]:bg-accent data-[kind=main]:text-accent-ink"
    >
      {props.children}
    </Base>
  );
}
