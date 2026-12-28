import { createMemo, createSignal } from "solid-js";
import { readMirror } from "../../data/mirror";
import { writePoint, type Pointed } from "../../data/point";
import { readCode, readRuns, writeAsk, writeLink, writeNote, writeShown, writeUndo } from "../../data/link";
import { readShown } from "../../data/shown";
import Screen from "../../ui/screens/Desk/Desk";
import Side from "../../ui/screens/Side/Side";
import { frameUrl, otherPaths, toAsk, toCells } from "../rules";
export default function Desk() {
  const runs = createMemo(() => readRuns(), { loadingValue: [] });
  const mirror = createMemo(() => readMirror(), { loadingValue: null });
  const cells = createMemo(() => toCells(mirror()?.port ? (mirror()?.paths ?? null) : null));
  const fresh = createMemo(() => readCode(), { loadingValue: null });
  // 指している所。次の頼みに付けて送り、送ったら外す
  const [pointed, setPointed] = createSignal<Pointed | null>(null);
  // 指した画面の道も覚える（直したあと、その画面を確かめ用の窓で開くため）
  const [path, setPath] = createSignal<string | undefined>(undefined);
  const point = (hit: (Parameters<typeof writePoint>[0] & { id: string }) | null) => {
    setPath(cells().find((c) => c.id === hit?.id)?.path);
    void writePoint(hit).then(setPointed);
  };
  return (
    <Screen
      lang="ja"
      canvasName="canvas"
      cells={cells()}
      frameOf={(slot, id) => frameUrl(mirror(), `f${slot}`, cells().find((c) => c.id === id)?.path)}
      fresh={fresh()}
      onFresh={(frames, now) => {
        void readShown(frames, now).then((s) => writeShown(now, s.of, s.ok));
      }}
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
            const at = pointed();
            const where = path();
            writeAsk(text, at ? { ...at, ...(where ? { path: where, others: otherPaths(cells(), where) } : {}) } : undefined);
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
