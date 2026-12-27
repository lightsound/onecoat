import { For, Show } from "solid-js";
import { Badge, Button, Shell, Stack, Text } from "@ui";
import { shops, yen } from "../data";
const tone = { 発送済み: "good", 準備中: "wait", 入金待ち: "bad" } as any;
const list = (s: number, only?: string) => Array.from({ length: 60 }, (_, i) => ({ id: 10480 - i - s * 60, name: shops[(i * 5 + s) % 7], date: `2026-12-${String(23 - (i % 22)).padStart(2, "0")}`, n: (i * 3 + s) % 9 + 1, state: only ?? ["発送済み", "準備中", "入金待ち"][(i + s) % 3] }));
export default function Orders(p: any) {
  return (
    <Shell title="Shop" now="注文" items={["注文", "商品", "お客さま", "在庫", "発送", "売上", "設定"]}>
      <Stack dir="row" justify="between"><Text size="2xl" weight={700}>注文一覧</Text><Button>書き出す</Button></Stack>
      <div style={{ height: "650px", overflow: "hidden", background: "var(--surface)", "border-radius": "14px", "box-shadow": "0 6px 24px rgb(0 0 0 / .12)" }}>
        <Show when={p.rows.length > 0} fallback={<Stack pad={48}><Text color="muted">注文はまだありません</Text></Stack>}>
          <For each={p.rows}>{(r: any) => (
            <div style={{ display: "grid", "grid-template-columns": "80px 1fr 130px 70px 110px 100px 90px", gap: "12px", "align-items": "center", padding: "9px 18px", "border-bottom": "1px solid var(--line)" }}>
              <Text mono>#{r.id}</Text><Text weight={600} truncate>{r.name}</Text><Text color="muted" mono>{r.date}</Text><Text>{r.n} 点</Text><Text mono>{yen(r.id)}</Text><Badge tone={tone[r.state]}>{r.state}</Badge><Button variant="soft">開く</Button>
            </div>
          )}</For>
        </Show>
      </div>
    </Shell>
  );
}
export const cases = [
  (s: number) => ({ args: { rows: list(s) } }),
  (s: number) => ({ args: { rows: list(s, "準備中") } }),
  (s: number) => ({ args: { rows: list(s, "入金待ち") } }),
  (s: number) => ({ args: { rows: list(s).slice(0, 4) } }),
  (s: number) => ({ args: { rows: s ? list(s + 9) : [] } }),
];
