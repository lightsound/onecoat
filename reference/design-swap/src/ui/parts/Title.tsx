import type { Element as View } from "solid-js";
import { Icon, type IconName } from "./Icon";
export function Title(props: { icon?: IconName; small?: boolean; children: View }) { return <h2 data-size={props.small ? "small" : "big"} class="flex items-center gap-2 text-ink font-title data-[size=big]:text-xl data-[size=small]:text-base">{props.icon ? <Icon name={props.icon} /> : null}{props.children}</h2>; }
