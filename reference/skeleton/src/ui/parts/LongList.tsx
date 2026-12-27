import { createVirtualizer, type VirtualItem, type Virtualizer } from "@ui-sdk/core";
import { createEffect, createSignal, For, onCleanup, type Element as View } from "solid-js";
/** 画面に付いたら始め、消えたら片づける */
function attach(start: (el: HTMLElement) => () => void) {
  const [el, setEl] = createSignal<HTMLElement | null>(null);
  createEffect(el, (e) => (e ? start(e) : undefined));
  return setEl;
}
function Row(props: { at: VirtualItem; total: number; list: Virtualizer; children: View }) {
  const ref = attach((el) => props.list.measure(props.at.index, el));
  return (
    <div
      ref={ref}
      role="listitem"
      aria-setsize={props.total}
      aria-posinset={props.at.index + 1}
      class="absolute inset-x-0 top-0 translate-y-(--at)"
      style={{ "--at": `${props.at.start}px` }}
    >
      {props.children}
    </div>
  );
}
/** 何千件あっても、見えている分だけ描く一覧。行の高さは描いてから測る */
export function LongList<T extends { id: string }>(props: { rows: readonly T[]; children: (row: T) => View }) {
  const list = createVirtualizer({ count: () => props.rows.length, key: (i) => props.rows[i]?.id ?? String(i), estimate: () => 80 });
  const [shown, setShown] = createSignal<readonly VirtualItem[]>([]);
  onCleanup(list.subscribe(() => setShown(list.items())));
  createEffect(
    () => props.rows,
    () => {
      list.refresh();
      setShown(list.items());
    },
  );
  const ref = attach((el) => list.connect(el));
  return (
    <div ref={ref} class="min-h-0 flex-1 overflow-y-auto">
      <div role="list" class="relative h-(--size)" style={{ "--size": `${shown().length > 0 ? list.size() : 0}px` }}>
        <For each={shown()} keyed={(v) => v.key}>
          {(v) => (
            <Row at={v()} total={props.rows.length} list={list}>
              <For each={props.rows.slice(v().index, v().index + 1)}>{(row) => props.children(row)}</For>
            </Row>
          )}
        </For>
      </div>
    </div>
  );
}
