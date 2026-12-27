import { createSignal } from "solid-js";
import type { Lang } from "../ui/types";
import { readLang } from "../data/read/lang";
import { writeLang } from "../data/write/lang";
const [lang, set] = createSignal<Lang>(readLang());
export { lang };
export function changeLang(next: Lang) { set(next); writeLang(next); }
