import { For, Show } from "solid-js";
import { Bars, Shell, Stack, Text } from "@ui";
import { yen } from "../data";
export default function Stats(p: any) {
  return (
    <Shell title="Shop" now="売上" items={["注文", "商品", "お客さま", "在庫", "発送", "売上", "設定"]}>
      <Stack dir="row" justify="between"><Text size="2xl" weight={700}>{p.title}</Text><Text size="sm" color="muted" mono>更新 {new Date().toLocaleTimeString("ja-JP")}</Text></Stack>
      <Stack dir="row" gap={16} align="stretch"><For each={["売上", "注文", "平均"]}>{(t, i) => <Stack grow pad={24} gap={4} bg="surface" radius={12}><Text size="sm" color="muted">{t}</Text><Text size="2xl" weight={700} mono>{yen(p.seed * 3 + i())}</Text></Stack>}</For></Stack>
      <Stack pad={24} gap={16} bg="surface" radius={12}><Text weight={700}>日ごとの売上</Text><Bars seed={p.seed} count={p.count} h={360} /></Stack>
    </Shell>
  );
}
export const cases = [
  (s: number) => ({ args: { title: "今月", seed: s * 5 + 1, count: 30 } }),
  (s: number) => ({ args: { title: "先月", seed: s * 5 + 2, count: 31 } }),
  (s: number) => ({ args: { title: "今週", seed: s * 5 + 3, count: 7 } }),
  (s: number) => ({ args: { title: "3か月", seed: s * 5 + 4, count: 13 } }),
  (s: number) => ({ args: { title: "今年", seed: s * 5 + 5, count: 12 } }),
];
