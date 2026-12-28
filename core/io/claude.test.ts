import { expect, test } from "bun:test";
import { Effect } from "effect";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askClaude, claudeArgs, claudeEnv, findClaude, streamReader, whyFailed } from "./claude";
const asked = { system: "sys", prompt: "頼み🎨", model: "m", effort: "low" };
test("Claude Codeの場所は、名指しがあればそれ、無ければ PATH とよく入っている場所から探す", () => {
  expect(findClaude({ ONECOAT_CLAUDE: "/x/claude" }, () => false)).toBe("/x/claude");
  expect(findClaude({ PATH: "/a:/b" }, (f) => f === "/b/claude")).toBe("/b/claude");
  expect(findClaude({ PATH: "/a" }, (f) => f === "/opt/homebrew/bin/claude")).toBe("/opt/homebrew/bin/claude");
  expect(findClaude({}, () => false)).toBeNull();
});
test("道具と設定を使わせない引数で動かし、APIキーは渡さない", () => {
  const args = claudeArgs(asked);
  expect(args.slice(args.indexOf("--tools"), args.indexOf("--tools") + 2)).toEqual(["--tools", ""]);
  for (const flag of ["-p", "--strict-mcp-config", "--safe-mode", "--disable-slash-commands", "--no-session-persistence"]) expect(args).toContain(flag);
  expect(claudeEnv({ ANTHROPIC_API_KEY: "k", ANTHROPIC_AUTH_TOKEN: "t", HOME: "/h", NONE: undefined })).toEqual({ HOME: "/h" });
});
test("1行ずつのJSONから、途中の文と最後の結果を読む。JSONでない行は捨てる", () => {
  const read = streamReader();
  expect(read.feed("not json")).toBe(false);
  expect(read.feed(JSON.stringify({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "FILE a" } } }))).toBe(true);
  expect(read.text()).toBe("FILE a");
  expect(read.done()).toBeNull();
  read.feed(JSON.stringify({ type: "result", result: "FILE a\nCUT x1", usage: { input_tokens: 5, output_tokens: 7, cache_read_input_tokens: 3 } }));
  expect(read.done()).toEqual({ text: "FILE a\nCUT x1", failed: false, usage: { input: 5, cacheWrite: 0, cacheRead: 3, output: 7 } });
});
test("うまくいかなかった理由を、次にする事が分かる文にする", () => {
  expect(whyFailed("error: unknown option '--safe-mode'", 1)).toContain("claude update");
  expect(whyFailed("Please log in", 1)).toContain("ログイン");
  expect(whyFailed("", 3)).toContain("終了コード 3");
});
/** にせのClaude Code。受け取った引数と頼みをファイルに残し、決まった返事を1行ずつのJSONで出す */
function fake(dir: string, body: string): string {
  const bin = join(dir, "claude");
  writeFileSync(
    bin,
    `#!/usr/bin/env bun\nconst prompt = await Bun.stdin.text();\nawait Bun.write(${JSON.stringify(join(dir, "got.json"))}, JSON.stringify({ args: process.argv.slice(2), prompt, key: process.env.ANTHROPIC_API_KEY ?? null }));\n${body}\n`,
  );
  chmodSync(bin, 0o755);
  return bin;
}
test("にせのClaude Codeを動かして、返事、時間、使った量を受け取る。頼みは標準入力で渡る", async () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-claude-"));
  const say = (o: unknown) => `console.log(${JSON.stringify(JSON.stringify(o))});`;
  const bin = fake(
    dir,
    [
      say({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "FILE" } } }),
      say({ type: "result", result: "FILE src/A.tsx\nCUT p4", usage: { input_tokens: 11, output_tokens: 4 } }),
    ].join("\n"),
  );
  const had = process.env["ANTHROPIC_API_KEY"];
  process.env["ANTHROPIC_API_KEY"] = "must-not-pass";
  try {
    const r = await Effect.runPromise(askClaude(asked, { bin, cwd: join(dir, "cwd") }));
    expect(r.text).toBe("FILE src/A.tsx\nCUT p4");
    expect(r.usage).toEqual({ input: 11, cacheWrite: 0, cacheRead: 0, output: 4 });
    expect(r.first).not.toBeNull();
    const got = JSON.parse(readFileSync(join(dir, "got.json"), "utf8")) as { args: string[]; prompt: string; key: string | null };
    expect(got.prompt).toBe("頼み🎨");
    expect(got.key).toBeNull();
    expect(got.args).toEqual(claudeArgs(asked));
  } finally {
    if (had === undefined) delete process.env["ANTHROPIC_API_KEY"];
    else process.env["ANTHROPIC_API_KEY"] = had;
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Claude Codeが失敗で終わったら、理由の文で失敗する", async () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-claude-"));
  // にせのClaude Code。頼みを読まずに、すぐ失敗で終わる
  const bin = join(dir, "claude");
  writeFileSync(bin, `#!/usr/bin/env bun\nconsole.error("Invalid API key · Please run /login"); process.exit(1);\n`, { mode: 0o755 });
  // 頼みを読まずに終わる相手に、長い頼みを渡す（書き込みが途中で切れても、相手の言った理由を返す。GitHubのMacで、ここが「EPIPE」になった）
  const r = await Effect.runPromise(Effect.result(askClaude({ ...asked, prompt: "あ".repeat(2_000_000) }, { bin, cwd: join(dir, "cwd") })));
  rmSync(dir, { recursive: true, force: true });
  expect(r._tag).toBe("Failure");
  expect(JSON.stringify(r)).toContain("ログイン");
});
