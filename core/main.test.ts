// 本体を本当に起こして、外枠の代わりに話しかける。1バイトずつ届いても、日本語が壊れないこと
import { expect, test } from "bun:test";
import { Schema } from "effect";
import { Down } from "../contract/page";
import { ToShell } from "../contract/shell";
import { readNotes } from "./io/store";
const read = Schema.decodeUnknownSync(Schema.fromJsonString(ToShell));
const readPage = Schema.decodeUnknownSync(Schema.fromJsonString(Down));
test("頼む → 直した → 戻す が、1バイトずつ届いても通る", async () => {
  const p = Bun.spawn(["bun", Bun.fileURLToPath(new URL("./main.ts", import.meta.url)), ":memory:"], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  const said: string[] = [];
  const say = async (m: unknown, slow = false) => {
    const bytes = new TextEncoder().encode(JSON.stringify(m) + "\n");
    for (const b of slow ? [...bytes].map((x) => new Uint8Array([x])) : [bytes]) {
      p.stdin.write(b);
      await p.stdin.flush();
      if (slow) await Bun.sleep(1);
    }
  };
  const page = (m: unknown) => ({ t: "page", page: 1, body: JSON.stringify(m) });
  let rest = "";
  const text = new TextDecoder();
  let state = "";
  for await (const chunk of p.stdout) {
    rest += text.decode(chunk, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    for (const l of lines) {
      const m = read(l);
      if (m.t === "ready") {
        await say(page({ t: "have", v: 0 }));
        await say(page({ t: "ask", id: "a", text: "角を丸く🎨" }), true);
      }
      if (m.t !== "page") continue;
      const d = readPage(m.body);
      if (d.t !== "rows") continue;
      for (const r of d.runs) {
        said.push(r.asked);
        state = r.state;
      }
      if (state === "done") await say(page({ t: "undo", id: "a" }));
      if (state === "undone") await p.stdin.end();
    }
  }
  expect(state).toBe("undone");
  expect(new Set(said)).toEqual(new Set(["角を丸く🎨"]));
  expect(await p.exited).toBe(0);
}, 10_000);
test("止めると、動いている仕事が止まり、戻したことになる（遅れて「直しました」にならない）", async () => {
  const p = Bun.spawn(["bun", Bun.fileURLToPath(new URL("./main.ts", import.meta.url)), ":memory:"], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  const say = async (m: unknown) => {
    p.stdin.write(JSON.stringify(m) + "\n");
    await p.stdin.flush();
  };
  const page = (m: unknown) => ({ t: "page", page: 1, body: JSON.stringify(m) });
  const states: string[] = [];
  const stopped: string[] = [];
  let rest = "";
  const text = new TextDecoder();
  for await (const chunk of p.stdout) {
    rest += text.decode(chunk, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    for (const l of lines) {
      const m = read(l);
      if (m.t === "ready") {
        await say(page({ t: "have", v: 0 }));
        // 30秒かかる仕事（にせのAI）を頼む
        await say(page({ t: "ask", id: "slow", text: "ゆっくり直す" }));
      }
      if (m.t === "stopped") {
        stopped.push(`${m.run} ${m.reason}`);
        // 止めたあと、すぐ終わる仕事を頼んで、それが終わるまで待つ（その間に、止めた仕事が「直しました」に変わらないこと）
        await say(page({ t: "ask", id: "quick", text: "角を丸く" }));
      }
      if (m.t !== "page") continue;
      const d = readPage(m.body);
      if (d.t !== "rows") continue;
      for (const r of d.runs) {
        states.push(`${r.id} ${r.state}`);
        if (r.id === "slow" && r.state === "thinking") await say({ t: "stop", run: "slow" });
        if (r.id === "quick" && r.state === "done") await p.stdin.end();
      }
    }
  }
  expect(stopped).toEqual(["slow asked"]);
  expect(states).toContain("slow undone");
  expect(states).not.toContain("slow done");
  expect(states.at(-1)).toBe("quick done");
  expect(await p.exited).toBe(0);
}, 10_000);
/** 本体を、映すアプリ（1ファイルだけの見本）つきで起こし、頼みを順に送る。画面に届いた状態と、そのときのファイルの中身を返す */
/** code が null なら、見本アプリ（samples/tournament）の写しを映す。直すファイルは、大会の表の画面 */
async function withMirror(
  code: string | null,
  script: (say: (m: unknown) => Promise<void>, file: string, state: (id: string) => string | undefined) => Promise<boolean>,
  // 本体を起こす前の用意。作業用のフォルダーを受け取り、本体に足して渡す環境の値を返す
  setup: (dir: string) => Record<string, string> = () => ({}),
) {
  const { cpSync, symlinkSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "onecoat-main-"));
  const repo = Bun.fileURLToPath(new URL("..", import.meta.url));
  if (code === null) {
    cpSync(join(repo, "samples/tournament"), join(dir, "app"), { recursive: true });
    symlinkSync(join(repo, "node_modules"), join(dir, "app/node_modules"));
  } else mkdirSync(join(dir, "app/src"), { recursive: true });
  const file = join(dir, code === null ? "app/src/ui/screens/Tournament/Tournament.tsx" : "app/src/Card.tsx");
  if (code !== null) writeFileSync(file, code);
  const p = Bun.spawn(["bun", Bun.fileURLToPath(new URL("./main.ts", import.meta.url)), join(dir, "store.db")], {
    stdin: "pipe",
    stdout: "pipe",
    stderr: "inherit",
    env: {
      ...process.env,
      MIRROR: join(dir, "app"),
      ONECOAT_TMP: join(dir, "tmp"),
      ...setup(dir),
    },
  });
  const say = async (m: unknown) => {
    p.stdin.write(JSON.stringify({ t: "page", page: 1, body: JSON.stringify(m) }) + "\n");
    await p.stdin.flush();
  };
  const states = new Map<string, string>();
  const said = new Map<string, string>();
  const kept = new Map<string, boolean>();
  let rest = "";
  const text = new TextDecoder();
  for await (const chunk of p.stdout) {
    rest += text.decode(chunk, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    let end = false;
    for (const l of lines) {
      const m = read(l);
      if (m.t === "ready") await say({ t: "have", v: 0 });
      if (m.t !== "page") continue;
      const d = readPage(m.body);
      if (d.t !== "rows") continue;
      for (const r of d.runs) {
        states.set(r.id, r.state);
        said.set(r.id, r.said);
        kept.set(r.id, r.kept === true);
      }
      end ||= await script(say, file, (id) => states.get(id));
    }
    if (end) await p.stdin.end();
  }
  expect(await p.exited).toBe(0);
  const result = { code: readFileSync(file, "utf8"), states, said, kept, left: readdirSync(join(dir, "tmp")), notes: readNotes(join(dir, "store.db")) };
  rmSync(dir, { recursive: true, force: true });
  return result;
}
const CARD = `export function Card() {
  return (
    <section>
      <h2 class="text-lg">部屋</h2>
      <p>1</p>
      <p>2</p>
      <p>3</p>
      <button class="rounded-sm">入る</button>
    </section>
  );
}
`;
test("指した所を頼むと、コードのその所だけが変わり、戻すと元に戻る。その間に人が保存した別の行は残る", async () => {
  const { writeFileSync, readFileSync } = await import("node:fs");
  let step = 0;
  const seen: string[] = [];
  const r = await withMirror(CARD, async (say, file, state) => {
    if (step === 0) {
      step = 1;
      await say({ t: "ask", id: "a", text: "「rounded-sm」を「rounded-lg」に", at: { file: "src/Card.tsx", line: 8 } });
    } else if (step === 1 && state("a") === "done") {
      step = 2;
      seen.push(readFileSync(file, "utf8"));
      // 人が、離れた行を直して保存する（すぐ隣の行だと、行ごとの突き合わせは「重なった」とみなし、戻さずに残す）
      writeFileSync(file, readFileSync(file, "utf8").replace("部屋", "部屋の名前"));
      await say({ t: "undo", id: "a" });
    } else if (step === 2 && state("a") === "undone") return true;
    return false;
  });
  expect(seen[0]).toBe(CARD.replace("rounded-sm", "rounded-lg"));
  expect(r.code).toBe(CARD.replace("部屋", "部屋の名前"));
  expect(r.left).toEqual([]);
  // 何を、どのAIで直し、どう終わったかが、記録に残る（19番）
  expect(r.notes.map((n) => [n.id, n.note.is, "result" in n.note ? n.note.result : n.note.ai])).toEqual([
    ["a", "ai", "stand-in"],
    ["a", "end", "done"],
    ["a", "undo", "undone"],
  ]);
  expect(r.notes[0]?.note).toMatchObject({ attempt: 1, kind: "fix", shown: ["src/Card.tsx"], usage: null });
}, 10_000);
/** 作業机のふりをして、指した所を直してもらう。書かれたら、「of 枚のうち ok 枚に映った」と答える。返すのは、最後の返事の文 */
async function askAsDesk(of: number, ok: number) {
  const { readFileSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  let step = 0;
  const r = await withMirror(CARD, async (say, file, state) => {
    if (step === 0) {
      step = 1;
      await say({ t: "desk" });
      await say({ t: "ask", id: "a", text: "「rounded-sm」を「rounded-lg」に", at: { file: "src/Card.tsx", line: 8 } });
    } else if (step === 1 && state("a") === "checking") {
      step = 2;
      const print = createHash("sha1").update(readFileSync(file, "utf8")).digest("hex").slice(0, 16);
      await say({ t: "shown", file: "src/Card.tsx", print, of, ok });
    } else if (state("a") === "done") return true;
    return false;
  });
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-lg"));
  return r.said.get("a") ?? "";
}
test("作業机が、全部の枠に映ったと答えたら、返事に何も添えない。映っていない枠があれば、枚数を添える", async () => {
  expect(await askAsDesk(3, 3)).not.toContain("映していない");
  expect(await askAsDesk(3, 1)).toContain("まだ新しいコードを映していない枠が、3枚のうち2枚あります。");
}, 20_000);
/** にせのClaude Codeの中身。頼みを読み捨て、決まった返事を、本物と同じ1行ずつのJSONで出す */
const claudeSays = (reply: string) =>
  `await Bun.stdin.text();\nconsole.log(JSON.stringify({ type: "result", result: ${JSON.stringify(reply)}, usage: { input_tokens: 1, output_tokens: 1 } }));`;
/** 指した所を、にせのClaude Codeに直してもらい、終わったときの状態、返事、コードを返す */
async function askClaudeOnce(fakeClaude: string) {
  const { writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  let asked = false;
  const r = await withMirror(
    CARD,
    async (say, _file, state) => {
      if (!asked) {
        asked = true;
        await say({ t: "ask", id: "a", text: "角を丸く", at: { file: "src/Card.tsx", line: 8 } });
      }
      return state("a") === "done" || state("a") === "failed";
    },
    // にせのClaude Codeを置き、本体を ONECOAT_AI=claude で起こして、これを Claude Code として動かさせる
    (dir) => {
      writeFileSync(join(dir, "claude"), `#!/usr/bin/env bun\n${fakeClaude}\n`, { mode: 0o755 });
      return { ONECOAT_AI: "claude", ONECOAT_CLAUDE: join(dir, "claude") };
    },
  );
  return { state: r.states.get("a"), said: r.said.get("a") ?? "", code: r.code };
}
test("Claude Codeにつなぐ形: 返ってきた短い命令でコードが変わる。質問が返ったら、直さずに質問を見せる。動かなければ、理由を見せる", async () => {
  const done = await askClaudeOnce(claudeSays("FILE src/Card.tsx\nSET button8 `rounded-sm` => `rounded-lg`"));
  expect(done.state).toBe("done");
  expect(done.code).toBe(CARD.replace("rounded-sm", "rounded-lg"));
  const asks = await askClaudeOnce(claudeSays("ASK どのくらい丸くしますか？"));
  expect(asks).toEqual({ state: "failed", said: "直していません。AIからの質問: どのくらい丸くしますか？", code: CARD });
  const broken = await askClaudeOnce(`console.error("Please run /login"); process.exit(1);`);
  expect(broken.state).toBe("failed");
  expect(broken.said).toContain("Claude Codeにログインしていません");
  expect(broken.code).toBe(CARD);
}, 30_000);
test("当てられない頼みは「直していない」になり、コードは変わらない", async () => {
  let asked = false;
  const r = await withMirror(CARD, async (say, _file, state) => {
    if (!asked) {
      asked = true;
      await say({ t: "ask", id: "a", text: "「rounded-xl」を「rounded-lg」に", at: { file: "src/Card.tsx", line: 8 } });
    }
    return state("a") === "failed";
  });
  expect(r.code).toBe(CARD);
  expect(r.said.get("a")).toStartWith("直していません。");
  expect(r.left).toEqual([]);
}, 10_000);
test("人がすぐ隣の行を書き直していたら、戻さずに残し、残したと知らせる。人の保存は消えない", async () => {
  const { writeFileSync, readFileSync } = await import("node:fs");
  let step = 0;
  const kept: (boolean | undefined)[] = [];
  const r = await withMirror(CARD, async (say, file, state) => {
    if (step === 0) {
      step = 1;
      await say({ t: "ask", id: "a", text: "「rounded-sm」を「rounded-lg」に", at: { file: "src/Card.tsx", line: 8 } });
    } else if (step === 1 && state("a") === "done") {
      step = 2;
      writeFileSync(file, readFileSync(file, "utf8").replace("<p>3</p>", "<p>三</p>"));
      await say({ t: "undo", id: "a" });
    } else if (step === 2) {
      kept.push(true);
      return true;
    }
    return false;
  });
  expect(r.states.get("a")).toBe("done");
  expect(r.kept.get("a")).toBe(true);
  expect(kept).toEqual([true]);
  expect(r.code).toBe(CARD.replace("rounded-sm", "rounded-lg").replace("<p>3</p>", "<p>三</p>"));
  expect(r.left).toEqual([]);
}, 10_000);
test("見本アプリで: 型が合わなくなる直しは、元に戻して1回直させ、それでもだめなら「直していない」と理由を言う。通る直しは、そのまま入る", async () => {
  const { readFileSync } = await import("node:fs");
  const at = { file: "src/ui/screens/Tournament/Tournament.tsx", line: 37 };
  let step = 0;
  let first = "";
  const r = await withMirror(null, async (say, file, state) => {
    if (step === 0) {
      step = 1;
      first = readFileSync(file, "utf8");
      // 部品に無い名前の値を渡す形にする（型が合わない）
      await say({ t: "ask", id: "bad", text: "「onClose=」を「onClos=」に", at });
    } else if (step === 1 && state("bad") === "failed") {
      step = 2;
      expect(readFileSync(file, "utf8")).toBe(first);
      await say({ t: "ask", id: "good", text: "「gap-x-3」を「gap-x-4」に", at: { ...at, line: 14 } });
    } else if (step === 2 && state("good") === "done") return true;
    return false;
  });
  expect(r.said.get("bad")).toStartWith("直していません。");
  expect(r.said.get("bad")).toContain("Tournament.tsx: typescript(TS");
  expect(r.code).toBe(first.replace("gap-x-3", "gap-x-4"));
  expect(r.left).toEqual([]);
}, 60_000);
