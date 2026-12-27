import { For, Show } from "solid-js";
import { Cover, IconButton, Shell, Stack, Text } from "@ui";
import { tracks } from "../data";
export default function Library(p: any) {
  return (
    <Shell title="Signal" now="ライブラリ" items={["ホーム", "ライブラリ", "さがす", "作者", "設定"]}>
      <Stack dir="row" justify="between"><Text size="2xl" weight={700}>{p.title}</Text><IconButton icon="list" label="並べ替え" variant="soft" /></Stack>
      <div style={{ display: "grid", "grid-template-columns": "repeat(5, 1fr)", gap: "20px" }}>
        <For each={p.list}>{(t: any) => <Stack gap={4}><Cover seed={t.seed} w={165} h={165} radius={12} /><Text weight={600} truncate>{t.title}</Text><Text size="sm" color="muted" truncate>{t.artist}</Text></Stack>}</For>
      </div>
    </Shell>
  );
}
export const cases = [
  (s: number) => ({ args: { title: "すべて", list: tracks(15, s + 0) } }),
  (s: number) => ({ args: { title: "お気に入り", list: tracks(10, s + 1) } }),
  (s: number) => ({ args: { title: "最近きいた", list: tracks(15, s + 2) } }),
  (s: number) => ({ args: { title: "ダウンロード済み", list: tracks(5, s + 3) } }),
  (s: number) => ({ args: { title: "プレイリスト", list: tracks(3, s + 4) } }),
];
