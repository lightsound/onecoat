import type { Element as View } from "solid-js";
/** アイコンだけのボタン。label は読み上げる名前 */
export function IconButton(props: { label: string; onClick: () => void; children: View }) {
  return <button type="button" aria-label={props.label} onClick={() => props.onClick()} class="grid size-9 place-items-center rounded-box border border-line bg-panel text-lg text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent">{props.children}</button>;
}
