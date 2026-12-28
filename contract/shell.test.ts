// 言葉の見本を型から作り、本物のGoに読ませて、同じ意味で返ってくるかを確かめる
import { expect, test } from "bun:test";
import { Arbitrary, Effect, Schema } from "effect";
import { ToCore, ToShell } from "./shell";
const root = Bun.fileURLToPath(new URL("..", import.meta.url));
const echo = (kind: string, all: readonly unknown[]) => {
  const r = Bun.spawnSync(["go", "run", "./shell", "--echo", kind], { cwd: root, stdin: Buffer.from(all.map((m) => JSON.stringify(m)).join("\n") + "\n") });
  if (!r.success) throw new Error(r.stderr.toString());
  return r.stdout
    .toString()
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as unknown);
};
// 絵文字の途中で切れた文字は、外枠が読むときに □ (U+FFFD) に替わる
const whole = (m: unknown): unknown =>
  typeof m === "string"
    ? m.toWellFormed()
    : Array.isArray(m)
      ? m.map(whole)
      : m && typeof m === "object"
        ? Object.fromEntries(Object.entries(m).map(([k, v]) => [k, whole(v)]))
        : m;
test("本体の言葉を、外枠が全部同じ意味で読める", () => {
  const all = Effect.runSync(Arbitrary.sampleEffect(Arbitrary.schema(ToShell), { count: 200, seed: 1 }));
  expect(echo("shell", all)).toEqual(all.map(whole));
}, 90_000);
test("外枠が作る言葉を、本体が全部読める", () => {
  // 読めない言葉があれば、ここで落ちる（decodeUnknownSync が投げる）
  const made = echo("made", []);
  expect(made.length).toBeGreaterThan(0);
  expect(made.map((m) => Schema.decodeUnknownSync(ToCore)(m))).toHaveLength(made.length);
}, 90_000);
