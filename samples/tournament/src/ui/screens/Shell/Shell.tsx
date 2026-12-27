import type { Element as View } from "solid-js";
import { For } from "solid-js";
import type { Lang } from "../../types";
import { text } from "./Shell.text";
const LANGS: { id: Lang; name: string }[] = [{ id: "ja", name: "日本語" }, { id: "en", name: "English" }];
export default function Shell(props: { lang: Lang; onLangChange: (lang: Lang) => void; children?: View }) {
  return (
    <div lang={props.lang} class="min-h-screen bg-page text-ink">
      <header class="flex items-center justify-between border-b border-line bg-panel px-4 py-2">
        <span class="font-semibold">{text[props.lang].appName}</span>
        <div role="group" aria-label={text[props.lang].language} class="flex gap-1">
          <For each={LANGS}>{(l) => (
            <button type="button" lang={l.id} aria-pressed={props.lang === l.id ? "true" : "false"} onClick={() => props.onLangChange(l.id)}
              class="min-h-9 rounded-box px-3 text-sm text-sub aria-pressed:bg-win aria-pressed:text-accent">{l.name}</button>
          )}</For>
        </div>
      </header>
      <main>{props.children}</main>
    </div>
  );
}
