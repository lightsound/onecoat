import { For, Show } from "solid-js";
import { Button, Cover, Notice, Screen, Stack, Text } from "@ui";
import { shops, yen } from "../data";
export default function Cart(p: any) {
  return (
    <Screen>
      <Stack dir="row" align="stretch" gap={32} pad={48} h={800}>
        <Stack grow gap={16}><Text size="2xl" weight={700}>カート</Text>
          <Show when={p.n > 0} fallback={<Notice icon="alert" title="カートは空です" body="気になる品を入れてみましょう" action="品を見る" />}>
            <For each={Array.from({ length: p.n }, (_, i) => i + p.seed)}>{(k) => <Stack dir="row" gap={16} pad={12} bg="surface" radius={12}><Cover seed={k + 3} w={80} h={80} radius={8} /><Stack grow><Text weight={600}>{shops[k % 7]}の品 {k}</Text><Text size="sm" color="muted">1点</Text></Stack><Text weight={700} mono>{yen(k)}</Text></Stack>}</For>
          </Show>
        </Stack>
        <Stack w={320} gap={16} pad={24} bg="raised" radius={16}><Text weight={700}>合計</Text><Text size="2xl" weight={700} mono>{p.n ? yen(p.seed + p.n) : "¥0"}</Text><Button>注文に進む</Button></Stack>
      </Stack>
    </Screen>
  );
}
export const cases = [
  (s: number) => ({ args: { n: 3, seed: s * 6 + 0 } }),
  (s: number) => ({ args: { n: 1, seed: s * 6 + 1 } }),
  (s: number) => ({ args: { n: 0, seed: s * 6 + 2 } }),
  (s: number) => ({ args: { n: 5, seed: s * 6 + 3 } }),
  (s: number) => ({ args: { n: 2, seed: s * 6 + 4 } }),
];
