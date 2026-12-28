import { createMemo, createSignal } from "solid-js";
import { readRuns, writeNote, writeStop } from "../../data/link";
import { readWhile } from "../../data/lost";
import Screen from "../../ui/screens/Stop/Stop";
import { running } from "../rules";
/** 止めるボタンの窓。動いている仕事を自分で聞き、押されたら全部に「止めて」を出す */
export default function Stop() {
  // 動いている仕事を読めなくなったら、画面にそう出し、理由は外枠の記録に残す
  const [lost, setLost] = createSignal(false);
  const runs = createMemo(
    () =>
      readWhile(readRuns, [], (why) => {
        setLost(true);
        void writeNote(`lost stop ${why}`);
      }),
    { loadingValue: [] },
  );
  return (
    <Screen
      lang="ja"
      running={running(runs())}
      lost={lost()}
      onStop={(ids) => {
        for (const id of ids) void writeStop(id);
      }}
    />
  );
}
