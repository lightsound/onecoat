import { createMemo, createSignal } from "solid-js";
import { readMirror } from "../../data/mirror";
import { writePoint, type Pointed } from "../../data/point";
import { readCode, readRuns, writeAsk, writeLink, writeNote, writeUndo } from "../../data/link";
import Screen from "../../ui/screens/Desk/Desk";
import Side from "../../ui/screens/Side/Side";
import { frameUrl, toAsk, toCells } from "../rules";
export default function Desk() {
  const runs = createMemo(() => readRuns(), { loadingValue: [] });
  const mirror = createMemo(() => readMirror(), { loadingValue: null });
  const cells = createMemo(() => toCells(mirror()?.port ? (mirror()?.paths ?? null) : null));
  const fresh = createMemo(() => readCode(), { loadingValue: null });
  // 指している所。次の頼みに付けて送り、送ったら外す
  const [pointed, setPointed] = createSignal<Pointed | null>(null);
  const point = (hit: Parameters<typeof writePoint>[0]) => {
    void writePoint(hit).then(setPointed);
  };
  return (
    <Screen
      lang="ja"
      canvasName="canvas"
      cells={cells()}
      frameOf={(slot, id) => frameUrl(mirror(), `f${slot}`, cells().find((c) => c.id === id)?.path)}
      fresh={fresh()}
      onPoint={point}
      onReady={(n) => {
        void writeNote(`painter ${n}`);
      }}
      side={
        <Side
          lang="ja"
          asks={runs().map(toAsk)}
          files={[]}
          target={pointed()}
          onAsk={(text) => {
            writeAsk(text, pointed() ?? undefined);
            point(null);
          }}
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
