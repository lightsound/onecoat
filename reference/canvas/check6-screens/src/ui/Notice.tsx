import { Button } from "./Button";
import { Icon } from "./Icon";
import { Text } from "./Text";
import type { IconName } from "./types";
/// 空や失敗を伝える小さな案内。actionを渡すとボタンが付く
export function Notice(p: { icon: IconName; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <div style={{ display: "flex", gap: "16px", "align-items": "center", padding: "20px", "border-radius": "var(--radius)", background: "var(--surface)" }}>
      <Icon name={p.icon} size={24} color="accent" />
      <span style={{ flex: "1 1 0", "min-width": "0", display: "flex", "flex-direction": "column" }}>
        <Text weight={600}>{p.title}</Text>
        <Text size="sm" color="muted">{p.body}</Text>
      </span>
      {p.action ? <Button variant="soft" onClick={() => p.onAction?.()}>{p.action}</Button> : null}
    </div>
  );
}
