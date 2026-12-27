import { BunRuntime } from "@effect/platform-bun";
import { Effect, FiberMap, Schema } from "effect";
import * as Page from "../contract/page";
import * as Shell from "../contract/shell";
import { Database } from "bun:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { answer } from "./io/ai";
import { diskFiles } from "./io/disk";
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
  // 一時ファイルの置き場は、まだ仮（Q29）。相手のリポジトリの外で、同じディスクの上
  const tmp = process.env["ONECOAT_TMP"] ?? (storeFile === ":memory:" ? mkdtempSync(join(tmpdir(), "onecoat-tmp-")) : join(dirname(storeFile), "onecoat-tmp"));
  const files = diskFiles(mirror, tmp);
  return { files, edits: new Edits(new Database(storeFile), files, mergeLines) };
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
  /** コードから、この直しを取り除く。取り除けた（または、もともと入っていない）なら true */
  const takeOut = (id: string) => {
    const state = fix?.edits.cancel(id) ?? null;
    if (state === "kept") console.error("戻せない。人が同じ所を書き直していた", id);
    return state !== "kept";
  };
  // 前に落ちたときの途中の仕事は、戻したことにする。コードに入っていた直しも取り除く（「直した」と言う前だったので）
  for (const { run } of runs.values()) if ((run.state === "thinking" || run.state === "checking") && takeOut(run.id)) happen({ is: "undone", id: run.id });
  type At = { readonly file: string; readonly line: number };
  const work = (id: string, text: string, at: At | undefined) =>
    Effect.gen(function* () {
      const shown = fix && at ? Fix.show(fix.files, at.file, at.line) : undefined;
      if (typeof shown === "string") return fail(id, shown);
      if (fix && shown) fix.edits.begin(id, [shown.file]);
      const a = yield* answer(text, shown);
      // ここから先は待たない。書く、記録する、を続けて行う（途中で止められない）
      const why = fix && shown ? Fix.write(fix.edits, id, shown, a.commands) : null;
      if (why !== null) return fail(id, why);
      happen({ is: "answered", id, said: a.said, screens: a.screens });
      happen({ is: "checked", id, ok: true });
    });
  /** 直せなかった。コードは変わっていない */
  const fail = (id: string, why: string) => {
    fix?.edits.cancel(id);
    happen({ is: "answered", id, said: `直していません。${why}`, screens: [] });
    happen({ is: "checked", id, ok: false });
  };
  const onPage = (page: number, m: Page.Up) => {
    switch (m.t) {
      case "have":
        return push(page, m.v);
      case "ask":
        // 送り直しで2回届いても、動いている仕事をやり直さない
        if (happen({ is: "asked", id: m.id, text: m.text })) start(m.id, work(m.id, m.text, m.at));
        return;
      case "undo":
        // 先にコードから取り除く。取り除けなければ、「戻した」とは言わない
        if (takeOut(m.id)) happen({ is: "undone", id: m.id });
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
        if (takeOut(m.run)) happen({ is: "undone", id: m.run });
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
