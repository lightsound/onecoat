// 本体のテストの共通部分。AI、ファイル、確認を偽物にする
import { Effect, Layer } from "effect"; import { TestClock } from "effect/testing"; import * as C from "./core";
export type World = { files: Map<string, string>; asked: { text: string; problems: string[] }[]; checks: number; writes: string[] };
export const world = (o: { files?: Record<string, string>; ask?: (text: string, problems: string[], n: number) => Effect.Effect<C.Edit[], C.AiError>; check?: (w: World) => Effect.Effect<string[]>; path?: string } = {}) => {
  const w: World = { files: new Map(Object.entries(o.files ?? { "a.tsx": "もと" })), asked: [], checks: 0, writes: [] };
  const layer = C.Core.layer.pipe(Layer.provideMerge(Layer.mergeAll(C.sqlite(o.path ?? ":memory:"), Layer.succeed(C.Ai, { ask: (text, problems) => Effect.suspend(() => { w.asked.push({ text, problems }); return (o.ask ?? ((t) => Effect.succeed([{ file: "a.tsx", text: t }])))(text, problems, w.asked.length); }) }),
    Layer.succeed(C.Files, { read: (f) => Effect.sync(() => w.files.has(f) ? w.files.get(f)! : null), write: (f, t) => Effect.yieldNow.pipe(Effect.andThen(Effect.sync(() => { w.writes.push(f); t === null ? w.files.delete(f) : w.files.set(f, t); }))), snapshot: Effect.sync(() => new Map(w.files)) }), Layer.succeed(C.Check, { run: Effect.suspend(() => { w.checks++; return (o.check ?? (() => Effect.succeed([])))(w); }) }))));
  return { w, layer }; };
export const run = <A, E>(e: Effect.Effect<A, E, any>, layer: Layer.Layer<any>) => Effect.runPromise(Effect.scoped(e.pipe(Effect.provide(layer), Effect.provide(TestClock.layer()))) as Effect.Effect<A, E>);
