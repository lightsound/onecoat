import type { Element as View } from "solid-js";
import { Icon, type IconName } from "./Icon";
export function Row(props: { icon: IconName; title: string; sub?: string; children?: View }) { return <div class="flex min-h-12 items-center gap-3 border-t border-line pt-2 text-ink"><Icon name={props.icon} /><div class="min-w-0 flex-1"><div class="text-sm font-semibold">{props.title}</div>{props.sub ? <div class="text-xs text-sub">{props.sub}</div> : null}</div>{props.children}</div>; }
