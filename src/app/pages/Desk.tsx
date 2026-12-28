import { createMemo, createSignal } from "solid-js";
import { readOr, readWhile } from "../../data/lost";
import { readMirror } from "../../data/mirror";
import { writePoint, type Pointed } from "../../data/point";
import { readCode, readRuns, writeAsk, writeLink, writeNote, writeShown, writeUndo } from "../../data/link";
import { readShown } from "../../data/shown";
import Screen from "../../ui/screens/Desk/Desk";
import Side from "../../ui/screens/Side/Side";
import { frameUrl, otherPaths, toAsk, toCells } from "../rules";
export default function Desk() {
  // 読めなかった物。画面に「読み込めませんでした」と出し、理由は外枠の記録に残す
  const [lost, setLost] = createSignal<readonly ("asks" | "mirror" | "code")[]>([]);
  const tell = (what: "asks" | "mirror" | "code") => (why: string) => {
    setLost((l) => [...l, what]);
    void writeNote(`lost ${what} ${why}`);
  };
  const runs = createMemo(() => readWhile(readRuns, [], tell("asks")), { loadingValue: [] });
  const mirror = createMemo(() => readOr(readMirror, tell("mirror")), { loadingValue: null });
  const cells = createMemo(() => toCells(mirror()?.port ? (mirror()?.paths ?? null) : null));
  const fresh = createMemo(() => readWhile(readCode, null, tell("code")), { loadingValue: null });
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
      mirrorLost={lost().includes("mirror")}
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
          asksLost={lost().includes("asks")}
          codeLost={lost().includes("code")}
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
