import { px } from "./types";
import type { Space } from "./types";
import "./Skeleton.css";
/// 読み込み中の場所取り
export function Skeleton(p: { w?: number; h: number; radius?: Space }) {
  return <div class="skeleton" style={{ width: p.w === undefined ? "100%" : px(p.w), height: px(p.h), "border-radius": px(p.radius ?? 8) }} />;
}
