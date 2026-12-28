import { BunRuntime } from "@effect/platform-bun";
import { Effect, FiberMap, Schema } from "effect";
import * as Page from "../contract/page";
import * as Shell from "../contract/shell";
import { Database } from "bun:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { answer } from "./io/ai";
import { targetCheck } from "./io/check";
import { screenLook, type Looked } from "./io/look";
import { diskFiles, tmpPlace } from "./io/disk";
import { Edits } from "./io/edits";
import * as Fix from "./io/fix";
import { mergeLines } from "./io/merge";
import * as Store from "./io/store";
import { apply, since, type Event, type Runs } from "./rules/runs";
const fromShell = Schema.decodeUnknownSync(Schema.fromJsonString(Shell.ToCore));
const toShell = Schema.encodeSync(Schema.fromJsonString(Shell.ToShell));
const fromPage = Schema.decodeUnknownSync(Schema.fromJsonString(Page.Up));
const toPage = Schema.encodeSync(Schema.fromJsonString(Page.Down));
const send = (m: Shell.ToShell) => {
  process.stdout.write(toShell(m) + "\n");
};
// 映すアプリの場所（外枠と同じ MIRROR）。あれば、指した所を本当に直せる。直しの記録は、頼みの記録と同じファイルに置く
const storeFile = process.argv[2] ?? ":memory:";
const mirror = process.env["MIRROR"];
function openEdits() {
  if (!mirror) return null;
  // 一時ファイルは、Onecoatの自分の置き場（記録のファイルの隣）。相手のリポジトリが別のディスクのときだけ、その隣の隠しフォルダー（Q29の答え）
  const own = process.env["ONECOAT_TMP"] ?? (storeFile === ":memory:" ? mkdtempSync(join(tmpdir(), "onecoat-tmp-")) : join(dirname(storeFile), "tmp"));
  const files = diskFiles(mirror, tmpPlace(own, mirror));
  return { files, edits: new Edits(new Database(storeFile), files, mergeLines), check: targetCheck(mirror) };
}
const main = Effect.gen(function* () {
  // 起こすと、まず片づける。途中だった直しは、ここで元に戻る（15番）
  const fix = openEdits();
  const store = yield* Store.Store;
  const jobs = yield* FiberMap.make<string>();
  const start = yield* FiberMap.runtime(jobs)<never>();
  let runs: Runs = yield* store.load;
  let v = Math.max(0, ...[...runs.values()].map((r) => r.v));
  const pages = new Map<number, number>();
  const push = (page: number, have: number) => {
    send({ t: "page", page, body: toPage({ t: "rows", from: have, to: v, runs: since(runs, have) }) });
    pages.set(page, v);
  };
  const happen = (e: Event) => {
    const next = apply(runs, v, e);
    if (next.v === v) return false;
    // 先に記録する。書けなかったら、起きなかったことにして、画面にも言わない（記録が正本。15番）
    const run = next.runs.get(e.id);
    const why = run ? store.save(next.v, run.run) : null;
    if (why !== null) {
      console.error("記録できない", e.is, e.id, why);
      return false;
    }
    ({ runs, v } = next);
    for (const [page, have] of pages) push(page, have);
    return true;
  };
  // 確かめ用の窓（あれば、その画面の番号）と、答えを待っている頼み
  let checker: number | null = null;
  let looks = 0;
  const waiting = new Map<number, (seen: Looked | null) => void>();
  /** 確かめ用の窓に、画面を開いて調べてもらう。窓が無い、決めた秒数答えない、窓が「調べられない」と言う、なら null */
  const look = screenLook((path, seconds, want) =>
    Effect.promise<Looked | null>(
      (signal) =>
        new Promise((done) => {
          const to = checker;
          if (to === null) return done(null);
          const n = ++looks;
          const end = (bad: Looked | null) => {
            waiting.delete(n);
            clearTimeout(late);
            done(bad);
          };
          const late = setTimeout(() => {
            console.error("見た目の確かめができない: 確かめ用の窓が", seconds, "秒答えない");
            end(null);
          }, seconds * 1000);
          signal.addEventListener("abort", () => end(null));
          waiting.set(n, end);
          send({ t: "page", page: to, body: toPage({ t: "look", n, path, ...(want ? { want } : {}) }) });
        }),
    ),
  );
  // 頼みごとに、ツールが書いたファイル（起こし直すと忘れる。知らせのためだけに使う）
  const wrote = new Map<string, string>();
  /** ツールが書いたファイルの今の指紋を、全部の画面に知らせる。古いコードのままの枠は、自分で開き直す */
  const tellCode = (id: string) => {
    const file = wrote.get(id);
    const code = file === undefined ? null : (fix?.files.read(file) ?? null);
    if (file === undefined || code === null) return;
    for (const page of pages.keys()) send({ t: "page", page, body: toPage({ t: "code", file, print: Fix.printOf(code) }) });
  };
  /** コードからこの直しを取り除き、「戻した」と記録する。人が同じ所を書き直していて取り除けなければ、何も変えずに「残した」と記録する */
  const takeOut = (id: string) => {
    // 直させた2回目の直しがあれば、そちらも見る（どちらか片方だけが、コードに入っている）
    const states = Fix.editIds(id).map((e) => fix?.edits.cancel(e) ?? null);
    happen({ is: states.includes("kept") ? "kept" : "undone", id });
    tellCode(id);
  };
  // 前に落ちたときの途中の仕事は、戻したことにする。コードに入っていた直しも取り除く（「直した」と言う前だったので）
  for (const { run } of runs.values())
    if (run.state === "thinking" || run.state === "checking") {
      for (const e of Fix.editIds(run.id)) fix?.edits.cancel(e);
      happen({ is: "undone", id: run.id });
    }
  type At = { readonly file: string; readonly line: number; readonly path?: string | undefined; readonly others?: readonly string[] | undefined };
  const work = (id: string, text: string, at: At | undefined) =>
    Effect.gen(function* () {
      if (!fix || !at) {
        // どこも指していない頼みは、まだコードを変えない（にせのAIの返事だけ）
        const a = yield* answer(text);
        happen({ is: "answered", id, said: a.said, screens: a.screens });
        happen({ is: "checked", id, ok: true });
        return;
      }
      // 見た目の確かめができなかったら true（画面に、そのことを出す）
      let unlooked = false;
      const out = yield* Fix.attempt(
        {
          edits: fix.edits,
          files: fix.files,
          // AIが考えている間に、直す前の確かめの結果を取っておく（元からある問題を、この直しのせいにしないため）
          ai: (asked, shown, problem) =>
            Effect.all(
              [
                answer(asked, shown, problem),
                problem === null ? fix.check.before : Effect.void,
                problem === null && at.path ? look.before(at.path, at.others) : Effect.void,
                // 直させるときは、戻してから書き直すまでに少し間を空ける。同じファイルを続けて2回変えると、相手のViteの見張りが2回目を見落とし、古い画面を配り続ける（2026-12-27、Linuxで見た）
                problem === null ? Effect.void : Effect.sleep("300 millis"),
              ],
              { concurrency: 4 },
            ).pipe(Effect.map(([a]) => a)),
          // 書いたあと、相手のアプリ自身の確かめ（型と書き方の決まり）を動かす。通れば、直した画面を確かめ用の窓で開いて、見た目を調べる
          check: () =>
            Effect.gen(function* () {
              const code = yield* fix.check.after();
              if (code?.revert) return code;
              const now = fix.files.read(at.file);
              const seen = at.path && now !== null ? yield* look.after(at.path, { file: at.file, print: Fix.printOf(now) }, at.others) : "cannot";
              unlooked = seen === "cannot";
              return seen === "cannot" ? code : (seen ?? code);
            }),
          written: (a) => {
            wrote.set(id, at.file);
            tellCode(id);
            happen({ is: "answered", id, said: a.said, screens: a.screens });
          },
        },
        id,
        text,
        at,
      );
      if (out.is === "done") {
        if (out.noticed !== null) happen({ is: "answered", id, said: `${out.said}\n\n確かめで気づいたこと: ${out.noticed}`, screens: out.screens });
        happen({ is: "checked", id, ok: true, unlooked });
        return;
      }
      // 直せなかった。コードは変わっていない
      happen({ is: "answered", id, said: `直していません。${out.why}`, screens: [] });
      happen({ is: "checked", id, ok: false });
    });
  const onPage = (page: number, m: Page.Up) => {
    switch (m.t) {
      case "have":
        return push(page, m.v);
      case "ask":
        // 送り直しで2回届いても、動いている仕事をやり直さない
        if (happen({ is: "asked", id: m.id, text: m.text })) start(m.id, work(m.id, m.text, m.at));
        return;
      case "checker":
        checker = page;
        return;
      case "looked":
        if (m.cannot !== undefined) {
          const why: Record<string, string> = {
            "no-frame": "枠が置かれない",
            "not-alive": "枠の中のアプリが動き出さない",
            "no-answer": "枠は動いているが、調べた結果を答えない",
          };
          console.error(
            "見た目の確かめができない:",
            why[m.cannot] ??
              (m.cannot.startsWith("threw-")
                ? `枠の中の調べるコードが転んだ: ${m.cannot.slice(6)}`
                : m.cannot.startsWith("stale-")
                  ? `枠が新しいコードを映さない（古いコードを名乗った回数 ${m.cannot.slice(6)}）`
                  : m.cannot),
          );
        }
        waiting.get(m.n)?.(m.cannot === undefined ? { bad: m.bad, files: m.files ?? [] } : null);
        return;
      case "undo":
        // 先にコードから取り除く。取り除けなければ、「戻した」とは言わない
        takeOut(m.id);
        return;
    }
  };
  const heard = (line: string) => {
    const m = fromShell(line);
    switch (m.t) {
      case "ping":
        return send({ t: "pong", n: m.n });
      case "stop":
        // 動いている仕事そのものを止めてから、戻したことにする（止めたあとに、遅れて「直しました」にならないように）
        start(`stop ${m.run}`, FiberMap.remove(jobs, m.run));
        takeOut(m.run);
        return send({ t: "stopped", run: m.run, reason: "asked" });
      case "page":
        return onPage(m.page, fromPage(m.body));
    }
  };
  // 読めない言葉が1つ来ても、ほかの仕事ごと落ちない。記録に残して次を聞く
  const onLine = (line: string) => {
    try {
      heard(line);
    } catch (why) {
      console.error("読めない言葉", line.slice(0, 200), why);
    }
  };
  send({ t: "ready" });
  yield* Effect.callback<void>((resume) => {
    let rest = "";
    process.stdin.setEncoding("utf8"); // 日本語の1文字が、届く切れ目で割れないように
    process.stdin.on("data", (d) => {
      rest += String(d);
      const lines = rest.split("\n");
      rest = lines.pop() ?? "";
      for (const l of lines) onLine(l);
    });
    process.stdin.on("end", () => {
      resume(Effect.void);
    });
  });
});
BunRuntime.runMain(main.pipe(Effect.provide(Store.layer(storeFile)), Effect.scoped));
