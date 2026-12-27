// 本体を本当に起こして、外枠の代わりに話しかける。1バイトずつ届いても、日本語が壊れないこと
import { expect, test } from "bun:test";
import { Schema } from "effect";
import { Down } from "../contract/page";
import { ToShell } from "../contract/shell";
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
