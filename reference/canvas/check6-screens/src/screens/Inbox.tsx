import { For, Show } from "solid-js";
import { Avatar, Badge, IconButton, Shell, Stack, Text } from "@ui";
import { people } from "../data";
const words = ["写真を送りました", "明日の打ち合わせの件です", "注文を確認しました", "ありがとうございます", "新しい曲を公開しました"];
export default function Inbox(p: any) {
  return (
    <Shell title="Signal" now="ホーム" items={["ホーム", "ライブラリ", "さがす", "作者", "設定"]}>
      <Stack dir="row" justify="between"><Text size="2xl" weight={700}>お知らせ</Text><IconButton icon="alert" label="設定" /></Stack>
      <For each={Array.from({ length: p.n }, (_, i) => i + p.seed)}>{(k) => <Stack dir="row" gap={16}><Avatar name={people[k % 8]!} seed={k} /><Stack grow><Text weight={600}>{people[k % 8]}</Text><Text size="sm" color="muted">{words[k % 5]}</Text></Stack><Show when={(k + p.seed) % 3 === 0}><Badge tone="wait">未読</Badge></Show></Stack>}</For>
    </Shell>
  );
}
export const cases = [
  (s: number) => ({ args: { n: 9, seed: s * 4 + 0 } }),
  (s: number) => ({ args: { n: 5, seed: s * 4 + 1 } }),
  (s: number) => ({ args: { n: 2, seed: s * 4 + 2 } }),
  (s: number) => ({ args: { n: 9, seed: s * 4 + 3 } }),
  (s: number) => ({ args: { n: 7, seed: s * 4 + 4 } }),
];
