import type { Element as View } from "solid-js";
import { IconButton } from "./IconButton";
import type { IconName } from "./Icon";
export function Page(props: { title: string; left: { icon: IconName; label: string }; right: { icon: IconName; label: string }; children: View }) { return <main class="flex min-h-screen flex-col gap-4 bg-page p-4 font-sans"><header class="flex items-center gap-2 text-ink"><IconButton icon={props.left.icon} label={props.left.label} /><h1 class="flex-1 text-lg font-title">{props.title}</h1><IconButton icon={props.right.icon} label={props.right.label} /></header>{props.children}</main>; }
