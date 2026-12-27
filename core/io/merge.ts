// 行ごとの3者の突き合わせ。gitの merge-file を使う（14番と同じ道具）。「戻す」で、自分の直しだけを取り除くのに使う。
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Merge } from "./edits";
/** from から to への変更を、今の中身 current に当てる。重なって当てられなければ undefined */
export const mergeLines: Merge = (current, from, to) => {
  if (current === from) return to;
  if (current === to) return current;
  // ファイルが無い、作る、消すが絡むときは、行では比べられない
  if (current === null || from === null || to === null) return undefined;
  const dir = mkdtempSync(join(tmpdir(), "onecoat-merge-"));
  try {
    writeFileSync(join(dir, "current"), current);
    writeFileSync(join(dir, "from"), from);
    writeFileSync(join(dir, "to"), to);
    const done = Bun.spawnSync(["git", "merge-file", "-p", join(dir, "current"), join(dir, "from"), join(dir, "to")]);
    // 0 = きれいに当たった。1以上 = 重なった所の数。負や大きい数 = 失敗
    return done.exitCode === 0 ? done.stdout.toString() : undefined;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
