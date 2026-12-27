import type { Lang } from "../../ui/types";
export function writeLang(lang: Lang): void { localStorage.setItem("lang", lang); }
