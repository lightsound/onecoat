import { For, Show } from "solid-js";
import { Avatar, Badge, Button, Cover, Screen, Stack, Text } from "@ui";
import { people, tracks } from "../data";
export default function Profile(p: any) {
  return (
    <Screen>
      <Stack pad={48} gap={32}>
        <Stack dir="row" gap={24}><Avatar name={p.name} seed={p.seed} size={132} /><Stack grow gap={8}><Text size="display" weight={700} truncate>{p.name}</Text><Stack dir="row" gap={8}><Badge tone="plain">{p.fans} 人がフォロー中</Badge><Show when={p.pro}><Badge tone="good">認証ずみ</Badge></Show></Stack></Stack><Button variant={p.follow ? "soft" : "solid"}>{p.follow ? "フォロー中" : "フォローする"}</Button></Stack>
        <Text size="xl" weight={700}>作品</Text>
        <div style={{ display: "grid", "grid-template-columns": "repeat(6, 1fr)", gap: "18px" }}><For each={p.list}>{(t: any) => <Stack gap={4}><Cover seed={t.seed} w={165} h={165} radius={12} /><Text size="sm" truncate>{t.title}</Text></Stack>}</For></div>
      </Stack>
    </Screen>
  );
}
export const cases = [
  (s: number) => ({ args: { name: people[(s + 0) % 8], seed: s * 5 + 0, fans: ((s + 0) * 317) % 9000, pro: false, follow: false, list: tracks(12, s + 0) } }),
  (s: number) => ({ args: { name: people[(s + 1) % 8], seed: s * 5 + 1, fans: ((s + 1) * 317) % 9000, pro: true, follow: false, list: tracks(6, s + 1) } }),
  (s: number) => ({ args: { name: people[(s + 2) % 8], seed: s * 5 + 2, fans: ((s + 2) * 317) % 9000, pro: false, follow: false, list: tracks(3, s + 2) } }),
  (s: number) => ({ args: { name: people[(s + 3) % 8], seed: s * 5 + 3, fans: ((s + 3) * 317) % 9000, pro: true, follow: true, list: tracks(12, s + 3) } }),
  (s: number) => ({ args: { name: people[(s + 4) % 8], seed: s * 5 + 4, fans: ((s + 4) * 317) % 9000, pro: false, follow: true, list: tracks(8, s + 4) } }),
];
