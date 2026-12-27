import { For, Show } from "solid-js";
import { Field, Notice, Shell, TrackRow, Stack, Text } from "@ui";
import { tracks } from "../data";
export default function Search(p: any) {
  return (
    <Shell title="Signal" now="さがす" items={["ホーム", "ライブラリ", "さがす", "作者", "設定"]}>
      <Field label="曲や作者の名前" value={p.word} hint={`${p.list.length}件`} />
      <Show when={p.list.length} fallback={<Notice icon="music" title="見つかりませんでした" body="別の言葉で試してください" action="条件を消す" />}>
        <Stack gap={4}><Text weight={700}>曲</Text><For each={p.list}>{(t: any) => <TrackRow track={t} />}</For></Stack>
      </Show>
    </Shell>
  );
}
export const cases = [
  (s: number) => ({ args: { word: "orbit", list: tracks(7, s + 0) } }),
  (s: number) => ({ args: { word: "夜", list: tracks(3, s + 1) } }),
  (s: number) => ({ args: { word: "zzz", list: tracks(0, s + 2) } }),
  (s: number) => ({ args: { word: "a", list: tracks(7, s + 3) } }),
  (s: number) => ({ args: { word: "Kei", list: tracks(1, s + 4) } }),
];
