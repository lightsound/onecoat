import { For, Match, Show, Switch } from "solid-js";
import { blocks, type Block, type Inline } from "../lib/markdown";
function Words(props: { parts: readonly Inline[]; onLink: (href: string) => void }) {
  return (
    <For each={props.parts} keyed={false}>
      {(p) => (
        <Switch fallback={p().text}>
          <Match when={p().is === "strong"}>
            <strong class="font-semibold">{p().text}</strong>
          </Match>
          <Match when={p().is === "code"}>
            <code class="rounded-sm bg-soft px-1 text-xs">{p().text}</code>
          </Match>
          <Match when={p().is === "break"}>
            <br />
          </Match>
          <Match when={link(p())}>
            {(l) => (
              <button type="button" class="text-accent underline" onClick={() => props.onLink(l().href)}>
                {l().text}
              </button>
            )}
          </Match>
        </Switch>
      )}
    </For>
  );
}
const link = (p: Inline) => (p.is === "link" ? p : null);
const pick = <K extends Block["is"]>(b: Block, is: K) => (b.is === is ? (b as Extract<Block, { is: K }>) : null);
function Blocks(props: { of: readonly Block[]; onLink: (href: string) => void }) {
  return (
    <For each={props.of} keyed={false}>
      {(b) => (
        <Switch>
          <Match when={pick(b(), "p")}>
            {(x) => (
              <p>
                <Words parts={x().parts} onLink={props.onLink} />
              </p>
            )}
          </Match>
          <Match when={pick(b(), "head")}>
            {(x) => (
              <p class="font-semibold">
                <Words parts={x().parts} onLink={props.onLink} />
              </p>
            )}
          </Match>
          <Match when={pick(b(), "list")}>
            {(x) => (
              <Show
                when={x().ordered}
                fallback={
                  <ul class="list-disc pl-5">
                    <Items of={x().items} onLink={props.onLink} />
                  </ul>
                }
              >
                <ol class="list-decimal pl-5" start={x().start}>
                  <Items of={x().items} onLink={props.onLink} />
                </ol>
              </Show>
            )}
          </Match>
          <Match when={pick(b(), "table")}>
            {(x) => (
              <div class="overflow-x-auto">
                <table>
                  <tbody>
                    <For each={x().rows} keyed={false}>
                      {(r) => (
                        <tr class="border-b border-line">
                          <For each={r()} keyed={false}>
                            {(c) => (
                              <td class="p-1">
                                <Words parts={c()} onLink={props.onLink} />
                              </td>
                            )}
                          </For>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </div>
            )}
          </Match>
          <Match when={pick(b(), "code")}>{(x) => <pre class="overflow-x-auto rounded-box bg-soft p-2 text-xs">{x().text}</pre>}</Match>
        </Switch>
      )}
    </For>
  );
}
function Items(props: { of: readonly (readonly Block[])[]; onLink: (href: string) => void }) {
  return (
    <For each={props.of} keyed={false}>
      {(i) => (
        <li>
          <Blocks of={i()} onLink={props.onLink} />
        </li>
      )}
    </For>
  );
}
/** AIの返事の文。書いている途中は writing を付けると、閉じていない記号を見せない */
export function Prose(props: { text: string; writing?: boolean; onLink: (href: string) => void }) {
  return (
    <div class="flex flex-col gap-2 text-sm leading-relaxed">
      <Blocks of={blocks(props.text, props.writing)} onLink={props.onLink} />
    </div>
  );
}
