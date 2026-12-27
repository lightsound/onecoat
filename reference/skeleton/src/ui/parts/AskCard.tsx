import type { Element as View } from "solid-js";
import { Show } from "solid-js";
import type { AskState } from "../types";
import { Prose } from "./Prose";
export function AskCard(props: { title: string; state: string; tone: AskState; said: string; onLink: (href: string) => void; children?: View }) {
  return (
    <article class="mb-2 flex flex-col gap-2 rounded-box border border-line bg-panel p-3">
      <header class="flex items-start justify-between gap-2">
        <h3 class="text-sm font-semibold text-ink">{props.title}</h3>
        <span data-tone={props.tone} class="shrink-0 text-xs text-sub data-[tone=done]:text-ok data-[tone=failed]:text-alert">
          {props.state}
        </span>
      </header>
      <Show when={props.said}>
        <Prose text={props.said} writing={props.tone === "thinking"} onLink={props.onLink} />
      </Show>
      {props.children}
    </article>
  );
}
