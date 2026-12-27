import { BunRuntime } from "@effect/platform-bun";
import { Effect, FiberMap, Schema } from "effect";
import * as Page from "../contract/page";
import * as Shell from "../contract/shell";
import { answer } from "./io/ai";
import * as Store from "./io/store";
import { apply, since, type Event, type Runs } from "./rules/runs";
const fromShell = Schema.decodeUnknownSync(Schema.fromJsonString(Shell.ToCore));
const toShell = Schema.encodeSync(Schema.fromJsonString(Shell.ToShell));
const fromPage = Schema.decodeUnknownSync(Schema.fromJsonString(Page.Up));
const toPage = Schema.encodeSync(Schema.fromJsonString(Page.Down));
const send = (m: Shell.ToShell) => {
  process.stdout.write(toShell(m) + "\n");
};
const main = Effect.gen(function* () {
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
  // 前に落ちたときの途中の仕事は、戻したことにする
  for (const { run } of runs.values()) if (run.state === "thinking" || run.state === "checking") happen({ is: "undone", id: run.id });
  const work = (id: string, text: string) =>
    Effect.gen(function* () {
      const a = yield* answer(text);
      happen({ is: "answered", id, ...a });
      happen({ is: "checked", id, ok: true });
    });
  const onPage = (page: number, m: Page.Up) => {
    switch (m.t) {
      case "have":
        return push(page, m.v);
      case "ask":
        // 送り直しで2回届いても、動いている仕事をやり直さない
        if (happen({ is: "asked", id: m.id, text: m.text })) start(m.id, work(m.id, m.text));
        return;
      case "undo":
        happen({ is: "undone", id: m.id });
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
        happen({ is: "undone", id: m.run });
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
BunRuntime.runMain(main.pipe(Effect.provide(Store.layer(process.argv[2] ?? ":memory:")), Effect.scoped));
