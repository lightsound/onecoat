// 本物の本体に、画面を2枚つなぐ。頼む・戻す・届かない・送り直す・開き直す・本体が落ちる を乱数で混ぜ、最後に全部が同じ答えになるか
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { Schema } from "effect";
import * as fc from "fast-check";
import { Down, type Up } from "../../contract/page";
import { ToShell } from "../../contract/shell";
import { Copy } from "./copy";
const root = Bun.fileURLToPath(new URL("../..", import.meta.url));
const read = Schema.decodeUnknownSync(Schema.fromJsonString(ToShell));
const readPage = Schema.decodeUnknownSync(Schema.fromJsonString(Down));
const dir = mkdtempSync(tmpdir() + "/world");
const built = Bun.spawnSync(["bun", "build", "core/main.ts", "--target=bun", `--outfile=${dir}/core.js`], { cwd: root });
if (!built.success) throw new Error(built.stderr.toString());
type Step = { do: "ask" | "undo" | "lose" | "reopen" | "crash" | "resend" | "junk"; at: number; n: number };
const step: fc.Arbitrary<Step> = fc.record({
  do: fc.constantFrom("ask", "ask", "ask", "undo", "undo", "lose", "reopen", "resend", "junk", "crash"),
  at: fc.constantFrom(0, 1),
  n: fc.nat(5),
});
let made = 0;
async function world(steps: readonly Step[]) {
  const db = `${dir}/${++made}.db`;
  const pages = new Map<number, Copy>();
  let last = 0,
    lose = 0,
    core: ReturnType<typeof boot>;
  function boot() {
    const p = Bun.spawn(["bun", `${dir}/core.js`, db], { stdin: "pipe", stdout: "pipe", stderr: "ignore" });
    void (async () => {
      let rest = "";
      const text = new TextDecoder();
      for await (const c of p.stdout) {
        rest += text.decode(c, { stream: true });
        const lines = rest.split("\n");
        rest = lines.pop() ?? "";
        for (const l of lines) {
          const m = read(l);
          if (m.t === "ready") for (const c of pages.values()) c.join();
          if (m.t === "page" && !(lose > 0 && lose--)) pages.get(m.page)?.hear(readPage(m.body));
        }
      }
    })();
    return p;
  }
  const open = (): number => {
    const id = ++last;
    pages.set(id, new Copy((m: Up) => void say(JSON.stringify({ t: "page", page: id, body: JSON.stringify(m) }))));
    pages.get(id)?.join();
    return id;
  };
  const say = (line: string) => {
    core.stdin.write(line + "\n");
    return core.stdin.flush();
  };
  core = boot();
  const at = [open(), open()];
  const asked = new Set<string>();
  for (const s of steps) {
    const id = at[s.at] ?? 0,
      p = pages.get(id),
      known = [...asked][s.n % Math.max(1, asked.size)];
    if (s.do === "ask") asked.add(p?.ask(`頼み${asked.size}`) ?? "");
    if (s.do === "undo" && known) p?.undo(known);
    if (s.do === "lose") lose = s.n;
    if (s.do === "resend") p?.join();
    if (s.do === "junk") await say(["{}", "", '{"t":"しらない"}', "こわれた"][s.n % 4] ?? "");
    if (s.do === "reopen" && p && !p.waiting) {
      pages.delete(id);
      at[s.at] = open();
    }
    if (s.do === "crash") {
      core.kill(9);
      await core.exited;
      core = boot();
    }
    await Bun.sleep(s.n * 3);
  }
  lose = 0;
  const show = () => [...pages.values()].map((c) => JSON.stringify(c.all().toSorted((a, b) => (a.id < b.id ? -1 : 1))));
  const calm = () => {
    const [a, b] = show();
    const runs = [...pages.values()][0]?.all() ?? [];
    return a === b && runs.length === asked.size && runs.every((r) => ["done", "undone"].includes(r.state));
  };
  for (let i = 0; i < 150 && !calm(); i++) {
    if (i % 10 === 0) for (const c of pages.values()) c.join(); // 本物では1秒ごとに名乗り直す
    await Bun.sleep(10);
  }
  const ok = calm(),
    seen = show();
  core.kill();
  await core.exited;
  return ok ? "" : `そろわない ${asked.size}件頼んだ ${seen.join(" / ")}`;
}
test("何が起きても、最後は全部の画面と本体が同じになる", async () => {
  const seed = Number(process.env.SEED ?? 7),
    runs = Number(process.env.RUNS ?? 12);
  await fc.assert(
    fc.asyncProperty(fc.array(step, { minLength: 6, maxLength: 14 }), async (steps) => {
      expect(await world(steps)).toBe("");
    }),
    { numRuns: runs, seed, endOnFailure: true },
  );
}, 60_000);
