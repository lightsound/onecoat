import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { Screen } from "./Screen";
import { Stack } from "./Stack";
import { Text } from "./Text";
/// 左にメニューがある画面の外枠
export function Shell(p: { title: string; now: string; items: string[]; children: JSX.Element }) {
  return (
    <Screen>
      <Stack dir="row" align="stretch" h={800}>
        <Stack w={210} pad={24} gap={16} bg="raised">
          <Text size="lg" weight={700}>{p.title}</Text>
          <For each={p.items}>{(t) => <Text weight={t === p.now ? 700 : 400} color={t === p.now ? "accent" : "text"}>{t}</Text>}</For>
        </Stack>
        <Stack grow pad={32} gap={24}>{p.children}</Stack>
      </Stack>
    </Screen>
  );
}
