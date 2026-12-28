// 直すたびの確かめのうち、相手のアプリ自身の確かめ（型と、書き方の決まり。3番の `vp check`）。AIは使わない（11番）。
// 相手に元からある問題は責めない。直す前の結果と比べて、増えた問題だけを言う。
import { Effect } from "effect";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Problem } from "./fix";
/** 確かめの出力から、問題を1件ずつ取り出す。行の番号は入れない（直すと行がずれるので、同じ問題を別の物と数えないため） */
export function problemsOf(output: string): string[] {
  const found: string[] = [];
  // 色の印を取る。場所の行は、環境で「,-[」にも「╭─[」にもなる（GitHubが貸すMacでは、色つきで後者だった）
  const plain = output
    .split(String.fromCodePoint(27))
    .map((part, i) => (i === 0 ? part : part.replace(/^\[[0-9;]*m/, "")))
    .join("");
  const lines = plain.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const head = /^\s*[x×!⚠]\s+(.+)$/.exec(lines[i] ?? "");
    if (!head?.[1]) continue;
    const at = lines.slice(i + 1, i + 8).find((l) => /^\s*(,-|╭─)\[/.test(l));
    const file = at ? /\[(.+?):\d+:\d+\]/.exec(at)?.[1] : undefined;
    found.push(file ? `${file}: ${head[1].trim()}` : head[1].trim());
  }
  return found;
}
/** 相手のアプリの確かめを1回動かす。動かせなければ null（確かめの道具が無い、設定が無い、時間切れ） */
/** 相手の確かめを待つ長さ（秒）。過ぎたら、動かせなかったことにする */
const SECONDS = 30;
const run = (root: string): Effect.Effect<string[] | null> =>
  Effect.promise(async (signal) => {
    const vp = join(root, "node_modules", ".bin", "vp");
    if (!existsSync(vp)) return null;
    const child = Bun.spawn([vp, "check", "--no-fmt", "src"], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      stdin: "ignore",
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    const stop = () => child.kill();
    signal.addEventListener("abort", stop);
    const late = setTimeout(stop, SECONDS * 1000);
    try {
      const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
      if (code === 0) return [];
      const found = problemsOf(`${out}\n${err}`);
      // 落ちたのに問題が1つも読めないのは、確かめそのものが動かなかったとき
      if (found.length === 0) console.error("相手のアプリの確かめを動かせない", root, `${out}\n${err}`.trim().slice(0, 1500));
      return found.length > 0 ? found : null;
    } finally {
      clearTimeout(late);
      signal.removeEventListener("abort", stop);
    }
  });
/**
 * 相手のアプリの確かめ役を作る。before は、直す前の結果を覚える（頼まれたら、AIが考えている間に動かしておく）。
 * after は、書いたあとに動かし、増えた問題があれば「戻して直させる問題」として返す（Q17: 型が合わない、書き方の決まり破り）。
 */
export function targetCheck(root: string) {
  let base: ReadonlySet<string> | null = null;
  return {
    /** 直す前の結果を持っているか（確かめを動かせたか） */
    ready: () => base !== null,
    before: Effect.gen(function* () {
      const found = yield* run(root);
      base = found && new Set(found);
    }),
    after: (): Effect.Effect<Problem | null> =>
      Effect.gen(function* () {
        const had = base;
        const found = yield* run(root);
        if (found === null || had === null) return null;
        const added = found.filter((p) => !had.has(p));
        // 通ったら、今の結果を次の「直す前」にする
        if (added.length === 0) base = new Set(found);
        return added.length === 0 ? null : { revert: true, why: added.slice(0, 3).join("\n") + (added.length > 3 ? `\n（ほか ${added.length - 3}件）` : "") };
      }),
  };
}
