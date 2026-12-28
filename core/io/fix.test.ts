import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { Effect } from "effect";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diskFiles } from "./disk";
import { Edits } from "./edits";
import { attempt, type Problem } from "./fix";
import { mergeLines } from "./merge";
const CARD = `export function Card() {
  return (
    <section>
      <h2 class="text-lg">部屋</h2>
      <button class="rounded-sm">入る</button>
    </section>
  );
}
`;
const good = "FILE src/Card.tsx\nSET button5 `rounded-sm` => `rounded-lg`";
const other = "FILE src/Card.tsx\nSET button5 `rounded-sm` => `rounded-full`";
/** 見本のリポジトリを作り、AIの返事と確かめの結果を順に渡して、1件直させる */
async function run(answers: readonly string[], checks: readonly (Problem | null)[], between: (file: string) => void = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-fix-"));
  mkdirSync(join(dir, "app/src"), { recursive: true });
  const file = join(dir, "app/src/Card.tsx");
  writeFileSync(file, CARD);
  const files = diskFiles(join(dir, "app"), join(dir, "tmp"));
  const edits = new Edits(new Database(":memory:"), files, mergeLines);
  const told: (string | null)[] = [];
  const written: string[] = [];
  let a = 0;
  let c = 0;
  const out = await Effect.runPromise(
    attempt(
      {
        edits,
        files,
        ai: (_text, _shown, problem) => {
          told.push(problem);
          return Effect.succeed({ said: `返事${a + 1}`, screens: [], commands: answers[a++] ?? "" });
        },
        check: () =>
          Effect.sync(() => {
            between(file);
            return checks[c++] ?? null;
          }),
        written: (answer) => written.push(answer.said),
      },
      "r1",
      "角を丸く",
      { file: "src/Card.tsx", line: 5 },
    ),
  );
  const result = {
    out,
    told,
    written,
    code: readFileSync(file, "utf8"),
    left: readdirSync(join(dir, "tmp")),
    states: ["r1", "r1#2"].map((e) => edits.state(e)),
  };
  rmSync(dir, { recursive: true, force: true });
  return result;
}
test("確かめに通れば、1回で直る", async () => {
  const r = await run([good], [null]);
  expect(r.out).toEqual({ is: "done", said: "返事1", screens: [], noticed: null });
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-lg"));
  expect(r.told).toEqual([null]);
});
test("戻すべき問題なら、元に戻し、問題を伝えて1回だけ直させる", async () => {
  const r = await run([good, other], [{ revert: true, why: "型が合わない" }, null]);
  expect(r.out).toEqual({ is: "done", said: "返事2", screens: [], noticed: null });
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-full"));
  expect(r.told).toEqual([null, "型が合わない"]);
  expect(r.states).toEqual(["stopped", "done"]);
  expect(r.left).toEqual([]);
});
test("直させてもだめなら、元のままにして、直していないと言う", async () => {
  const r = await run(
    [good, other],
    [
      { revert: true, why: "型が合わない" },
      { revert: true, why: "画面に何も出ない" },
    ],
  );
  expect(r.out).toEqual({ is: "failed", why: "画面に何も出ない" });
  expect(r.code).toBe(CARD);
  expect(r.told).toHaveLength(2);
  expect(r.left).toEqual([]);
});
test("見せるだけの問題（崩れなど）は、戻さずに、気づいたこととして出す", async () => {
  const r = await run([good], [{ revert: false, why: "文字がはみ出している" }]);
  expect(r.out).toEqual({ is: "done", said: "返事1", screens: [], noticed: "文字がはみ出している" });
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-lg"));
  expect(r.told).toEqual([null]);
});
test("命令が当てられないときも、理由を伝えて1回だけ直させる。書く前なので、コードは変わらない", async () => {
  const r = await run(["FILE src/Card.tsx\nSET button9 `a` => `b`", good], [null]);
  expect(r.out.is).toBe("done");
  expect(r.told[1]).toContain("button9");
  expect(r.written).toEqual(["返事2"]);
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-lg"));
});
test("確かめている間に人が同じ行を書き直していたら、戻さずに残し、問題だけ見せる", async () => {
  const r = await run([good], [{ revert: true, why: "型が合わない" }], (file) => writeFileSync(file, readFileSync(file, "utf8").replace("入る", "はいる")));
  expect(r.out).toEqual({ is: "done", said: "返事1", screens: [], noticed: "型が合わない" });
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-lg").replace("入る", "はいる"));
  expect(r.told).toEqual([null]);
});
test("見た目だけでなく処理も変わる直しは、戻さずに、変わった所を知らせる", async () => {
  const r = await run(['FILE src/Card.tsx\nSET button5 `class="rounded-sm"` => `class="rounded-lg" disabled`'], [null]);
  expect(r.out).toMatchObject({ is: "done", noticed: "見た目だけでなく、処理も変わりました（1か所）: 5行目 button の disabled 「true」を足した" });
  expect(r.code).toContain("disabled");
});
test("処理の知らせと、確かめで気づいたことは、両方とも見せる", async () => {
  const r = await run(
    ['FILE src/Card.tsx\nSET button5 `class="rounded-sm"` => `class="rounded-lg" disabled`'],
    [{ revert: false, why: "文字がはみ出している" }],
  );
  expect(r.out).toMatchObject({ is: "done", noticed: expect.stringMatching(/^見た目だけでなく、処理も変わりました.* \/ 文字がはみ出している$/) });
});
