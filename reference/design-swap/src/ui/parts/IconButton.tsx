import { Icon, type IconName } from "./Icon";
/** 絵だけのボタン。label は読み上げる名前 */
export function IconButton(props: { icon: IconName; label: string }) {
  return <button type="button" aria-label={props.label} title={props.label} class="grid size-10 shrink-0 place-items-center rounded-button text-ink hover:bg-soft"><Icon name={props.icon} /></button>;
}
