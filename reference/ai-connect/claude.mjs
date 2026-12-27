// 利用者のMacに入っているClaude Codeを、そのまま1回だけ動かす。
// ログイン情報には触らない。道具・外部接続・ほかの設定は使わず、文章だけを返させる。
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function findClaude() {
  if (process.env.DESIGN_TOOL_CLAUDE) return process.env.DESIGN_TOOL_CLAUDE;
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), path.join(os.homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"];
  return dirs.map((d) => path.join(d, "claude")).find((f) => fs.existsSync(f));
}

export function askClaude({ system, prompt, model, effort, cwd, onText, signal }) {
  const bin = findClaude();
  if (!bin) return Promise.reject(new Error("Claude Codeが見つかりません。ターミナルで claude が動くか確かめてください"));
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
    "--system-prompt", system, "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--safe-mode",
    "--disable-slash-commands", "--no-session-persistence"];
  if (model) args.push("--model", model);
  if (effort) args.push("--effort", effort);
  // APIキーがあると従量課金に切り替わるため、必ずログイン済みのサブスクで動くように外す
  const env = { ...process.env };
  for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"]) delete env[k];
  fs.mkdirSync(cwd, { recursive: true });

  return new Promise((ok, fail) => {
    const started = performance.now();
    const child = spawn(bin, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], signal });
    let rest = "", err = "", text = "", first, result;
    child.stdin.on("error", () => {});
    child.stdin.end(prompt);
    child.stderr.on("data", (d) => (err += d));
    child.stdout.setEncoding("utf8").on("data", (d) => {
      const lines = (rest + d).split("\n");
      rest = lines.pop();
      for (const line of lines) {
        let e;
        try { e = JSON.parse(line); } catch { continue; }
        const delta = e.type === "stream_event" && e.event?.type === "content_block_delta" ? e.event.delta : undefined;
        if (delta?.type === "text_delta") { first ??= performance.now() - started; text += delta.text; onText?.(text); }
        if (e.type === "result") result = e;
      }
    });
    child.on("error", fail);
    child.on("close", (code) => {
      if (!result || result.is_error || code) {
        const why = String(result?.result || err || `終了コード ${code}`).trim();
        if (/unknown option/i.test(why)) return fail(new Error("Claude Codeが古いようです。ターミナルで claude update を実行してください"));
        return fail(new Error(/log ?in|authenticat|credential|401/i.test(why) ? "Claude Codeにログインしていません。ターミナルで claude を開き、サブスクのアカウントでログインしてください" : `Claude Codeが止まりました: ${why.slice(0, 300)}`));
      }
      const u = result.usage ?? {};
      const usage = { input: u.input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, output: u.output_tokens ?? 0 };
      ok({ text: result.result ?? text, usage, turns: result.num_turns ?? 1, seconds: (performance.now() - started) / 1000, firstText: first && first / 1000 });
    });
  });
}
