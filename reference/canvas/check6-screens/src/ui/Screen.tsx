import type { JSX } from "@solidjs/web";
import { px } from "./types";
import "./tokens.css";
import "./Screen.css";
/// 画面の一番外側。大きさを固定する
export function Screen(p: { w?: number; h?: number; children: JSX.Element }) {
  return <main class="screen" style={{ width: px(p.w ?? 1200), height: px(p.h ?? 800) }}>{p.children}</main>;
}
