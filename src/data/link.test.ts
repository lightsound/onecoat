// 画面の通信(src/data)と処理(src/app)を、組み立てた本物の本体につなぐ。外枠だけ代わり（番号を配って運ぶだけ）
import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { Schema } from "effect";
import { ToShell } from "../../contract/shell";
import type { Run } from "../../contract/page";
import type { Ask } from "../ui/types";
const root = Bun.fileURLToPath(new URL("../..", import.meta.url));
const read = Schema.decodeUnknownSync(Schema.fromJsonString(ToShell));
const pages = new Map<number, (line: string) => void>();
let last = 0,
  drop = 0; // 画面へ届けずに捨てる通の数
const db = mkdtempSync(tmpdir() + "/link") + "/a.db";
const built = Bun.spawnSync(["bun", "build", "core/main.ts", "--target=bun", `--outfile=${db}.js`], { cwd: root });
if (!built.success) throw new Error(built.stderr.toString());
const core = Bun.spawn(["bun", `${db}.js`, db], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
void (async () => {
  let rest = "";
  const text = new TextDecoder();
  for await (const c of core.stdout) {
    rest += text.decode(c, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    for (const l of lines) {
      const m = read(l);
      if (m.t === "page" && !(drop > 0 && drop--)) pages.get(m.page)?.(m.body);
    }
  }
})();
const run = async (cmd: string, args: unknown[]) => {
  if (cmd === "Core.Open") {
    pages.set(++last, args[0] as (l: string) => void);
    pages.get(last)!(String(last));
  }
  if (cmd === "Core.Up") {
    core.stdin.write(JSON.stringify({ t: "page", page: args[0], body: args[1] }) + "\n");
    await core.stdin.flush();
  }
};
void mock.module("mygo-runtime", () => ({
  bind:
    (cmd: string, to: (...a: unknown[]) => unknown[]) =>
    (...a: unknown[]) =>
      run(cmd, to(...a)),
  Channel: function (f: unknown) {
    return f;
  },
}));
type Link = typeof import("./link");
// 画面を1枚開く。1枚ごとに別のファイルとして読み、覚えている物を分ける
const page = async (n: number) => {
  const link = (await import(`./link.ts?p=${n}`)) as Link;
  const { toAsk } = await import("../app/rules");
  let now: Ask[] = [];
  void (async () => {
    for await (const all of link.readRuns() as AsyncIterable<Run[]>) now = all.map(toAsk);
  })();
  return { ...link, now: () => now };
};
const until = async (f: () => boolean) => {
  for (let i = 0; i < 200 && !f(); i++) await Bun.sleep(5);
  return f();
};
let a: Awaited<ReturnType<typeof page>>, b: typeof a;
beforeAll(async () => {
  a = await page(1);
  b = await page(2);
});
afterAll(() => core.kill());
const states = (p: typeof a) => p.now().map((r) => `${r.asked}:${r.state}`);
test("つながる前の頼みも届き、返事は本体の文のまま、開いている画面すべてに出る", async () => {
  a.writeAsk("一");
  void a.open();
  void b.open();
  a.writeAsk("二");
  expect(await until(() => states(a).join() === "一:done,二:done" && states(b).join() === "一:done,二:done")).toBe(true);
  expect(a.now()[0]!.said).toStartWith("**一** を直しました");
  expect(b.now()).toEqual(a.now());
});
test("戻すと、戻したになる", async () => {
  a.writeUndo(a.now()[0]!.id);
  expect(await until(() => states(b)[0] === "一:undone")).toBe(true);
  expect(states(a)).toHaveLength(2);
});
test("途中の1通が届かなくても、次の1通で追いつく", async () => {
  drop = 6; // 「三」の3つの変化が、両方の画面へ1つも届かない
  b.writeAsk("三");
  await until(() => drop === 0);
  b.writeAsk("四");
  expect(await until(() => [a, b].every((p) => states(p).join() === "一:undone,二:done,三:done,四:done"))).toBe(true);
  expect(a.now()).toEqual(b.now());
});
test("保存された中身は、最後の状態と同じ", async () => {
  const { Database } = await import("bun:sqlite");
  const rows = () =>
    new Database(db, { readonly: true })
      .query("select body from run")
      .all()
      .map((r) => (JSON.parse((r as { body: string }).body) as Run).state)
      .sort()
      .join();
  expect(await until(() => rows() === "done,done,done,undone")).toBe(true);
});
