import { createMemo } from "solid-js";
import { readMirror } from "../../data/mirror";
import { readRuns, writeAsk, writeLink, writeNote, writeUndo } from "../../data/link";
import Screen from "../../ui/screens/Desk/Desk";
import Side from "../../ui/screens/Side/Side";
import { frameUrl, toAsk, toCells } from "../rules";
export default function Desk() {
  const runs = createMemo(() => readRuns(), { loadingValue: [] });
  const mirror = createMemo(() => readMirror(), { loadingValue: null });
  const cells = createMemo(() => toCells(mirror()?.port ? (mirror()?.paths ?? null) : null));
  return (
    <Screen
      lang="ja"
      canvasName="canvas"
      cells={cells()}
      frameOf={(slot, id) => frameUrl(mirror(), `f${slot}`, cells().find((c) => c.id === id)?.path)}
      onReady={(n) => {
        void writeNote(`painter ${n}`);
      }}
      side={
        <Side
          lang="ja"
          asks={runs().map(toAsk)}
          files={[]}
          onAsk={writeAsk}
          onUndo={writeUndo}
          onLink={(h) => {
            void writeLink(h);
          }}
          onPick={() => {}}
        />
      }
    />
  );
}
