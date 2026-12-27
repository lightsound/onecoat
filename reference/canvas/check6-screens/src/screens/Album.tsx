import { For, Show } from "solid-js";
import { Button, Cover, Stack, Screen, Text, TrackRow } from "@ui";
import { track, tracks } from "../data";
export default function Album(p: any) {
  return (
    <Screen>
      <Stack dir="row" align="stretch" gap={40} pad={48} h={800}>
        <Stack w={420} gap={16}><Cover seed={p.head.seed} w={420} h={420} radius={24} /><Text size="2xl" weight={700}>{p.head.title}</Text><Text size="lg" color="muted">{p.head.artist}</Text><Stack dir="row" gap={12}><Button>再生する</Button><Button variant="soft">保存</Button></Stack></Stack>
        <Stack grow><For each={p.list}>{(t: any) => <TrackRow track={t} />}</For></Stack>
      </Stack>
    </Screen>
  );
}
export const cases = [
  (s: number) => ({ args: { head: track(s * 5 + 0), list: tracks(9, s + 0) } }),
  (s: number) => ({ args: { head: track(s * 5 + 1), list: tracks(6, s + 1) } }),
  (s: number) => ({ args: { head: track(s * 5 + 2), list: tracks(3, s + 2) } }),
  (s: number) => ({ args: { head: track(s * 5 + 3), list: tracks(10, s + 3) } }),
  (s: number) => ({ args: { head: track(s * 5 + 4), list: tracks(1, s + 4) } }),
];
