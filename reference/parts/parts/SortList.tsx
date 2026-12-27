import { createChange, createReorder, definePrimitive, type ReorderDraft, type ReorderMessage } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/solid/primitive";
import type { Element as View } from "solid-js";
import { For } from "solid-js";
type Options = { value?: string[]; onValueChange?: (value: string[]) => void; label?: (id: string) => string; message?: (m: ReorderMessage) => string };
/** つかんで、または Space と矢印で順番を変える一覧 */
const list = definePrimitive({
  name: "sort-list-2",
  options: { value: "value", onValueChange: "callback", label: "callback", message: "callback" },
  state: (options: Options) => ({ value: options.value ?? [], moving: null as ReorderDraft | null }),
  controlled: ["value"],
  sync: (options) => (options.value ? { value: options.value } : {}),
  api: (context) => {
    const change = createChange(context);
    return {
      reorder: createReorder(context, { slot: "item", key: "value", draft: "moving", preview: true, set: (value, details) => change("value", value, details), label: (key) => context.options().label?.(key), message: (m) => context.options().message?.(m) ?? "" }),
    };
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({ attrs: () => ({ role: "list" }), state: (state, { api }) => ({ order: api.reorder.order(state) }) }),
    item: slot<{ value: string }>({ props: { value: "string" }, attrs: (state, part) => ({ role: "listitem", "data-selected": part.api.reorder.moving(state, part.key) ? "" : undefined }), bind: (el, part) => part.api.reorder.bind(el, part) }),
    grip: slot<{ value: string }>({
      props: { value: "string" },
      attrs: () => ({ type: "button", style: "touch-action:none" }),
      on: { keydown: (event, { api, key }) => { api.reorder.keydown(event, key); }, pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key) },
    }),
  }),
});
const { Root, Item, Grip } = createParts(list, { root: "ul", item: "li", grip: "button" });
export function SortList(props: { label: string; order: string[]; name: (id: string) => string; grip: (name: string) => string; said: (m: ReorderMessage) => string; onSort: (order: string[]) => void; row: (id: string, index: () => number) => View }) {
  return (
    <Root value={props.order} onValueChange={(order: string[]) => props.onSort(order)} label={props.name} message={props.said} aria-label={props.label} class="flex flex-col gap-1">
      {(state: { order: string[] }) => (
        <For each={state.order} keyed={(id) => id}>{(id, i) => (
          <Item value={id()} class="flex items-center gap-1 rounded-box border border-line bg-panel pr-3 text-sm text-ink data-selected:bg-win">
            <Grip value={id()} aria-label={props.grip(props.name(id()))} class="grid size-11 shrink-0 cursor-grab place-items-center rounded-box text-sub outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"><span class="icon-[lucide--grip-vertical]" /></Grip>{props.row(id(), i)}
          </Item>
        )}</For>
      )}
    </Root>
  );
}
