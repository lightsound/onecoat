import { Cover } from "./Cover";
import { Text } from "./Text";
import { time } from "./types";
import type { Track } from "./types";
import "./TrackRow.css";
/// 曲の1行（カバー画像、曲名、アーティスト、長さ）
export function TrackRow(p: { track: Track; onClick?: () => void }) {
  return (
    <button type="button" class="track-row" onClick={() => p.onClick?.()}>
      <Cover seed={p.track.seed} w={48} h={48} radius={8} />
      <span class="grow">
        <Text weight={600} truncate>{p.track.title}</Text>
        <Text size="sm" color="muted" truncate>{p.track.artist}</Text>
      </span>
      <Text size="sm" color="muted" mono>{time(p.track.seconds)}</Text>
    </button>
  );
}
