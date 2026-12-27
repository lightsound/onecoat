import { Icon, type IconName } from "./Icon";
/** 絵と短い文を1組にした、1つの情報 */
export function Fact(props: { icon: IconName; text: string; tone?: "alert" | "accent" }) { return <span data-variant={props.tone ?? "plain"} class="inline-flex items-center gap-1.5 text-sm text-sub data-[variant=accent]:text-accent data-[variant=alert]:text-alert"><Icon name={props.icon} />{props.text}</span>; }
