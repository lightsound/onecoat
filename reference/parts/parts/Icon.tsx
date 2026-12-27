/** 画面で使う絵の名前。どの集まりの絵にするかは、ここだけで決める */
const look = {
  trophy: "icon-[lucide--trophy] size-6",
  calendar: "icon-[lucide--calendar] size-6",
  star: "icon-[lucide--star] size-6",
  bell: "icon-[lucide--bell] size-6",
} as const;
export type IconName = keyof typeof look;
/** 飾りの絵。読み上げの名前は、まわりのボタンに付ける */
export function Icon(props: { name: IconName }) {
  return <span aria-hidden="true" class={look[props.name]} />;
}
