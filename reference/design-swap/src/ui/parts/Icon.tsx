import { icons } from "../design/icons";
export type IconName = keyof typeof icons;
/** 飾りの絵。名前だけを書く。どの絵になるかは design/icons.ts が決める */
export function Icon(props: { name: IconName }) {
  return <span aria-hidden="true" data-icon={props.name} class="inline-grid size-icon shrink-0 *:size-full"><span class={icons[props.name]} /></span>;
}
