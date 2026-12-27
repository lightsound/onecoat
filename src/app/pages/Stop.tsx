import { createMemo } from "solid-js";
import { readRuns, writeStop } from "../../data/link";
import Screen from "../../ui/screens/Stop/Stop";
import { running } from "../rules";
/** 止めるボタンの窓。動いている仕事を自分で聞き、押されたら全部に「止めて」を出す */
export default function Stop() {
  const runs = createMemo(() => readRuns(), { loadingValue: [] });
  return (
    <Screen
      lang="ja"
      running={running(runs())}
      onStop={(ids) => {
        for (const id of ids) void writeStop(id);
      }}
    />
  );
}
