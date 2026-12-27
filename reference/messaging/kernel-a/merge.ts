// 行ごとの3者の突き合わせ。git merge-file を使う（14番と同じ道具）。ぶつかったら null
import { writeFileSync, mkdtempSync } from "node:fs"; const d = mkdtempSync("/tmp/w/rev/d/mg-");
export function merge3(base: string | null, cur: string | null, to: string | null): string | null | undefined {
  if (cur === base) return to; if (cur === to) return cur; if (base === null || cur === null || to === null) return undefined;
  writeFileSync(d + "/b", base); writeFileSync(d + "/c", cur); writeFileSync(d + "/t", to);
  const r = Bun.spawnSync(["git", "merge-file", "-p", d + "/c", d + "/b", d + "/t"]); return r.exitCode === 0 ? r.stdout.toString() : undefined;
}
