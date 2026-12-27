import type { Element as View } from "solid-js";
/** 小さなひとこと。うまくいかなかった知らせは tone="alert" */
export function Hint(props: { children: View; tone?: "plain" | "alert" }) {
  return (
    <p role="status" data-tone={props.tone ?? "plain"} class="text-xs text-sub data-[tone=alert]:text-alert">
      {props.children}
    </p>
  );
}
