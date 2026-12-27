import { Errored, For, Loading, Show } from "solid-js";
import { Cover, IconButton, Notice, Screen, Skeleton, Stack, Text, TrackRow, Waveform, time } from "@ui";
import type { Track } from "@ui";
import { track, tracks } from "../data";

/** この画面が欲しいデータの形。モックも本番も、これに合わせて渡す。 */
export type SignalProps = {
  track: Track;
  position: number;
  playing: boolean;
  liked: boolean;
  queue: Track[];
  onPlayPause?: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onSeek?: (seconds: number) => void;
  onLike?: () => void;
  onSelect?: (id: string) => void;
  onRetryQueue?: () => void;
};

export default function Signal(p: SignalProps) {
  return (
    <Screen w={1200} h={800}>
      <Stack dir="row" align="stretch" h={800}>
        <Loading fallback={<Skeleton w={480} h={800} radius={0} />}>
          <Cover seed={p.track.seed} w={480} h={800} label={`${p.track.title}のカバー画像`} />
        </Loading>

        <Stack grow pad={48} justify="between">
          <Loading fallback={<NowPlayingSkeleton />}>
            <Stack gap={32}>
              <Stack dir="row" justify="between" align="start" gap={24}>
                <Stack grow gap={4}>
                  <Text size="sm" weight={600} color="accent">Signal</Text>
                  <Text size="display" weight={700} truncate>{p.track.title}</Text>
                  <Text size="lg" color="muted" truncate>{p.track.artist}</Text>
                </Stack>
                <IconButton icon="heart" label={p.liked ? "お気に入りから外す" : "お気に入りに入れる"} variant={p.liked ? "soft" : "ghost"} onClick={() => p.onLike?.()} />
              </Stack>

              <Stack gap={8}>
                <Waveform seed={p.track.seed} seconds={p.track.seconds} position={p.position} h={88} onSeek={(s) => p.onSeek?.(s)} />
                <Stack dir="row" justify="between">
                  <Text size="sm" weight={600} mono>{time(p.position)}</Text>
                  <Text size="sm" color="muted" mono>{time(p.track.seconds)}</Text>
                </Stack>
              </Stack>

              <Stack dir="row" justify="center" gap={24}>
                <IconButton icon="previous" label="前の曲" onClick={() => p.onPrevious?.()} />
                <IconButton icon={p.playing ? "pause" : "play"} label={p.playing ? "一時停止" : "再生"} size="lg" variant="solid" onClick={() => p.onPlayPause?.()} />
                <IconButton icon="next" label="次の曲" onClick={() => p.onNext?.()} />
              </Stack>
            </Stack>
          </Loading>

          <Stack gap={8} h={252}>
            <Text size="lg" weight={700}>Up Next</Text>
            <Errored fallback={<Notice icon="alert" title="次の曲を読み込めませんでした" body="再生中の曲はそのまま聴けます" action="もう一度" onAction={() => p.onRetryQueue?.()} />}>
              <Loading fallback={<QueueSkeleton />}>
                <Show when={p.queue.length > 0} fallback={<Notice icon="music" title="次の曲はありません" body="この曲が終わると再生が止まります" />}>
                  <Stack>
                    <For each={p.queue.slice(0, 3)}>{(track) => <TrackRow track={track} onClick={() => p.onSelect?.(track.id)} />}</For>
                  </Stack>
                </Show>
              </Loading>
            </Errored>
          </Stack>
        </Stack>
      </Stack>
    </Screen>
  );
}

function NowPlayingSkeleton() {
  return (
    <Stack gap={32}>
      <Stack gap={12}>
        <Skeleton w={80} h={16} />
        <Skeleton w={420} h={60} />
        <Skeleton w={180} h={24} />
      </Stack>
      <Skeleton h={88} />
      <Stack dir="row" justify="center">
        <Skeleton w={240} h={72} radius={40} />
      </Stack>
    </Stack>
  );
}

function QueueSkeleton() {
  return (
    <Stack gap={12} pad={12}>
      <Skeleton h={48} />
      <Skeleton h={48} />
      <Skeleton h={48} />
    </Stack>
  );
}

const base = (s: number): SignalProps => ({ track: track(s), position: 40 + s * 23, playing: s % 2 === 0, liked: s % 3 === 0, queue: tracks(3, s + 1) });
export const cases = [
  (s: number) => ({ args: base(s) }),
  (s: number) => ({ args: { ...base(s), playing: false, liked: false, position: 0 } }),
  (s: number) => ({ args: { ...base(s), queue: [] } }),
  (s: number) => ({ args: base(s), wait: { queue: "loading" } }),
  (s: number) => ({ args: base(s), wait: { queue: "failed" } }),
];
