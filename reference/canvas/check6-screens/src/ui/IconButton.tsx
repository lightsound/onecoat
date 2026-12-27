import { Icon } from "./Icon";
import { px } from "./types";
import type { IconName } from "./types";
import "./IconButton.css";
const buttonSize = { sm: 36, md: 48, lg: 72 };
/// アイコンだけの丸いボタン。labelは読み上げ用
export function IconButton(p: { icon: IconName; label: string; size?: "sm" | "md" | "lg"; variant?: "ghost" | "soft" | "solid"; onClick?: () => void }) {
  return (
    <button type="button" class={`icon-button ${p.variant ?? "ghost"}`} aria-label={p.label} onClick={() => p.onClick?.()} style={{ width: px(buttonSize[p.size ?? "md"]), height: px(buttonSize[p.size ?? "md"]) }}>
      <Icon name={p.icon} size={Math.round(buttonSize[p.size ?? "md"] * 0.46)} />
    </button>
  );
}
