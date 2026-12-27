import type { Lang } from "../../ui/types";
export function readLang(): Lang { return localStorage.getItem("lang") === "en" ? "en" : "ja"; }
