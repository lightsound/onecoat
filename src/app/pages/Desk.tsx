import { createMemo } from "solid-js";
import { readRuns, writeAsk, writeLink, writeNote, writeUndo } from "../../data/link";
import Screen from "../../ui/screens/Desk/Desk";
import Side from "../../ui/screens/Side/Side";
import { toAsk } from "../rules";
const cells = Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, x: (i % 8) * 1400, y: Math.floor(i / 8) * 1000 }));
export default function Desk() {
  const runs = createMemo(() => readRuns(), { loadingValue: [] });
  return (
    <Screen
      lang="ja"
      canvasName="canvas"
      cells={cells}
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
