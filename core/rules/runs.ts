// 判断だけ。時計、乱数、ファイル、通信は使わない
import type { Run } from "../../contract/page";
export type Runs = ReadonlyMap<string, { v: number; run: Run }>;
export type Event =
  | { is: "asked"; id: string; text: string }
  | { is: "answered"; id: string; said: string; screens: readonly string[] }
  // unlooked は、通ったが、見た目の確かめはできなかった
  | { is: "checked"; id: string; ok: boolean; unlooked?: boolean }
  | { is: "undone"; id: string }
  // 戻そうとしたが、人が同じ所を書き直していたので、何も変えずに残した
  | { is: "kept"; id: string };
const over = (r: Run) => r.state === "done" || r.state === "undone" || r.state === "failed";
/** 出来事を1つ当てる。変わらなければ null */
export function step(run: Run | undefined, e: Event): Run | null {
  switch (e.is) {
    case "asked":
      return run ? null : { id: e.id, asked: e.text, state: "thinking", said: "", screens: [] };
    case "answered":
      // 確認中にもう一度届くのは、直させたあとの新しい返事か、確かめで気づいたことを足した文
      if (run?.state === "thinking") return { ...run, state: "checking", said: e.said, screens: e.screens };
      return run?.state === "checking" && run.said !== e.said ? { ...run, said: e.said, screens: e.screens } : null;
    case "checked":
      return run?.state === "checking" ? { ...run, state: e.ok ? "done" : "failed", ...(e.ok && e.unlooked ? { unlooked: true } : {}) } : null;
    case "undone":
      return run && (run.state === "done" || !over(run)) ? { id: run.id, asked: run.asked, state: "undone", said: run.said, screens: run.screens } : null;
    case "kept":
      return run?.state === "done" && !run.kept ? { ...run, kept: true } : null;
  }
}
export function apply(runs: Runs, v: number, e: Event): { runs: Runs; v: number } {
  const run = step(runs.get(e.id)?.run, e);
  return run ? { runs: new Map(runs).set(e.id, { v: v + 1, run }), v: v + 1 } : { runs, v };
}
export const since = (runs: Runs, v: number): Run[] => [...runs.values()].filter((r) => r.v > v).map((r) => r.run);
