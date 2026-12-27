import { For, Show } from "solid-js";
import { Cover, IconButton, Meter, Screen, Stack, Text, Waveform } from "@ui";
import { track } from "../data";
export default function Radio(p: any) {
  return (
    <Screen>
      <Stack h={800} pad={64} justify="between">
        <Stack dir="row" gap={32}><Cover seed={p.now.seed} w={320} h={320} radius={24} /><Stack grow gap={8}><Text color="accent" weight={700}>{p.live ? "放送中" : "録音"}</Text><Text size="display" weight={700}>{p.now.title}</Text><Text size="lg" color="muted">{p.now.artist}</Text><Show when={p.live}><Meter count={16} /></Show></Stack></Stack>
        <Waveform seed={p.now.seed} seconds={p.now.seconds} position={p.at} h={160} />
        <Stack dir="row" justify="center" gap={24}><IconButton icon="previous" label="前" /><IconButton icon={p.live ? "pause" : "play"} label="再生" size="lg" variant="solid" /><IconButton icon="next" label="次" /></Stack>
      </Stack>
    </Screen>
  );
}
export const cases = [
  (s: number) => ({ args: { now: track(s * 5 + 0), live: true, at: 20 + s * 9 } }),
  (s: number) => ({ args: { now: track(s * 5 + 1), live: true, at: 90 + s * 9 } }),
  (s: number) => ({ args: { now: track(s * 5 + 2), live: true, at: 140 + s * 9 } }),
  (s: number) => ({ args: { now: track(s * 5 + 3), live: false, at: 0 + s * 9 } }),
  (s: number) => ({ args: { now: track(s * 5 + 4), live: false, at: 60 + s * 9 } }),
];
