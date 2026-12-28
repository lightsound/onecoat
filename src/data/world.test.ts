// 本物の本体に、画面を2枚つなぐ。頼む・戻す・届かない・送り直す・開き直す・本体が落ちる を乱数で混ぜ、最後に全部が同じ答えになるか
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { Schema } from "effect";
import * as fc from "fast-check";
import { Down, type Up } from "../../contract/page";
import { heard } from "../../checks/core-kit";
import { Copy } from "./copy";
const root = Bun.fileURLToPath(new URL("../..", import.meta.url));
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
/** 本体1つと画面2枚の世界。本体は落として起こし直せる。画面は開き直せる */
class World {
  readonly db = `${dir}/${++made}.db`;
  readonly pages = new Map<number, Copy>();
  readonly asked = new Set<string>();
  last = 0;
  lose = 0;
  core = this.boot();
  readonly at = [this.open(), this.open()];
  boot() {
    const p = Bun.spawn(["bun", `${dir}/core.js`, this.db], { stdin: "pipe", stdout: "pipe", stderr: "ignore" });
    void (async () => {
      for await (const m of heard(p.stdout)) {
        if (m.t === "ready") for (const c of this.pages.values()) c.join();
        if (m.t === "page" && !(this.lose > 0 && this.lose--)) this.pages.get(m.page)?.hear(readPage(m.body));
      }
    })();
    return p;
  }
  open(): number {
    const id = ++this.last;
    this.pages.set(id, new Copy((m: Up) => void this.say(JSON.stringify({ t: "page", page: id, body: JSON.stringify(m) }))));
    this.pages.get(id)?.join();
    return id;
  }
  say(line: string) {
    this.core.stdin.write(line + "\n");
    return this.core.stdin.flush();
  }
  reopen(s: Step) {
    const id = this.at[s.at] ?? 0;
    if (!this.pages.get(id) || this.pages.get(id)?.waiting) return;
    this.pages.delete(id);
    this.at[s.at] = this.open();
  }
  async crash() {
    this.core.kill(9);
    await this.core.exited;
    this.core = this.boot();
  }
  /** 筋書きの1歩を行う */
  async act(s: Step) {
    const p = this.pages.get(this.at[s.at] ?? 0);
    const known = [...this.asked][s.n % Math.max(1, this.asked.size)];
    const acts: Record<Step["do"], () => unknown> = {
      ask: () => this.asked.add(p?.ask(`頼み${this.asked.size}`) ?? ""),
      undo: () => known && p?.undo(known),
      lose: () => (this.lose = s.n),
      resend: () => p?.join(),
      junk: () => this.say(["{}", "", '{"t":"しらない"}', "こわれた"][s.n % 4] ?? ""),
      reopen: () => this.reopen(s),
      crash: () => this.crash(),
    };
    await acts[s.do]();
    await Bun.sleep(s.n * 3);
  }
  show() {
    return [...this.pages.values()].map((c) => JSON.stringify(c.all().toSorted((a, b) => (a.id < b.id ? -1 : 1))));
  }
  /** 2枚の画面が同じで、頼んだ物が全部、終わった状態で見えているか */
  calm() {
    const [a, b] = this.show();
    const runs = [...this.pages.values()][0]?.all() ?? [];
    return a === b && runs.length === this.asked.size && runs.every((r) => ["done", "undone"].includes(r.state));
  }
}
async function world(steps: readonly Step[]) {
  const w = new World();
  for (const s of steps) await w.act(s);
  w.lose = 0;
  for (let i = 0; i < 150 && !w.calm(); i++) {
    if (i % 10 === 0) for (const c of w.pages.values()) c.join(); // 本物では1秒ごとに名乗り直す
    await Bun.sleep(10);
  }
  const ok = w.calm(),
    seen = w.show();
  w.core.kill();
  await w.core.exited;
  return ok ? "" : `そろわない ${w.asked.size}件頼んだ ${seen.join(" / ")}`;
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
