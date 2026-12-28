// 使う人のMacに入っている、無改造のClaude Codeを、裏で1回だけ動かす（4番）。Claude Codeを呼ぶのは、このファイルだけ。
// ログインの情報には触らない。道具、外へのつなぎ、ほかの設定は使わせず、文だけを返させる。使うのは、本人がログインしたサブスクだけ。
import { Effect } from "effect";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import type { Usage } from "../rules/notes";
/** seconds は全部の時間、first は最初の文字が出るまでの時間（出なければ null） */
export type Reply = { readonly text: string; readonly usage: Usage; readonly seconds: number; readonly first: number | null };
export type Asked = { readonly system: string; readonly prompt: string; readonly model: string; readonly effort: string };
/** Claude Codeの場所。ONECOAT_CLAUDE があればそれ。無ければ、PATH と、よく入っている場所から探す。見つからなければ null */
export function findClaude(env: Readonly<Record<string, string | undefined>>, exists: (file: string) => boolean = existsSync): string | null {
  if (env["ONECOAT_CLAUDE"]) return env["ONECOAT_CLAUDE"];
  const dirs = [...(env["PATH"] ?? "").split(delimiter), join(homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"];
  return dirs.map((d) => join(d, "claude")).find((f) => exists(f)) ?? null;
}
/** Claude Codeに渡す引数。道具なし、設定なし、会話を残さない */
export const claudeArgs = (a: Asked): string[] =>
  [
    ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages"],
    ["--system-prompt", a.system, "--tools", "", "--strict-mcp-config", "--setting-sources", ""],
    ["--safe-mode", "--disable-slash-commands", "--no-session-persistence"],
    ["--model", a.model, "--effort", a.effort],
  ].flat();
/** Claude Codeに渡す環境。APIキーがあると従量課金に切り替わるので、必ず外す（APIキーでの利用はしない） */
export function claudeEnv(env: Readonly<Record<string, string | undefined>>): Record<string, string> {
  const out: Record<string, string> = {};
  const drop = new Set(["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"]);
  for (const [k, v] of Object.entries(env)) if (v !== undefined && !drop.has(k)) out[k] = v;
  return out;
}
type Line = {
  type?: unknown;
  event?: { type?: unknown; delta?: { type?: unknown; text?: unknown } };
  result?: unknown;
  is_error?: unknown;
  usage?: Record<string, unknown>;
};
const num = (v: unknown) => (typeof v === "number" ? v : 0);
/** 1行をJSONとして読む。読めない行は、外枠の記録に残して null */
function parseLine(line: string): Line | null {
  try {
    return JSON.parse(line) as Line;
  } catch (why) {
    if (line.trim() !== "") console.error("Claude Codeの読めない行:", line.slice(0, 200), String(why));
    return null;
  }
}
const usageOf = (u: Record<string, unknown> = {}): Usage => ({
  input: num(u["input_tokens"]),
  cacheWrite: num(u["cache_creation_input_tokens"]),
  cacheRead: num(u["cache_read_input_tokens"]),
  output: num(u["output_tokens"]),
});
/** 文が少し増えた、という行なら、その増えた分。違えば null */
function deltaText(e: Line): string | null {
  if (e.type !== "stream_event" || e.event?.type !== "content_block_delta") return null;
  const delta = e.event.delta;
  return delta?.type === "text_delta" && typeof delta.text === "string" ? delta.text : null;
}
/** Claude Codeが1行ずつ出すJSONを読みためる。text は途中までの文、done は最後の結果（まだなら null） */
export function streamReader() {
  let text = "";
  let done: { text: string; failed: boolean; usage: Usage } | null = null;
  return {
    /** 1行を読む。文が増えたら true */
    feed(line: string): boolean {
      const e = parseLine(line);
      if (e === null) return false;
      if (e.type === "result") done = { text: typeof e.result === "string" ? e.result : text, failed: e.is_error === true, usage: usageOf(e.usage) };
      const more = deltaText(e);
      text += more ?? "";
      return more !== null;
    },
    text: () => text,
    done: () => done,
  };
}
/** 子プロセスの出力を最後まで読み、行ごとに読み役へ渡す。返すのは、最初の文字が出るまでの秒数（出なければ null） */
async function readAll(out: AsyncIterable<Uint8Array>, read: ReturnType<typeof streamReader>, started: number): Promise<number | null> {
  let first: number | null = null;
  let rest = "";
  const decoder = new TextDecoder();
  for await (const chunk of out) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) if (read.feed(line)) first ??= (performance.now() - started) / 1000;
  }
  return first;
}
/** うまくいかなかった理由を、人に見せる文にする */
export function whyFailed(said: string, code: number | null): string {
  const why = said.trim() || `終了コード ${code}`;
  if (/unknown option/i.test(why)) return "Claude Codeが古いようです。ターミナルで claude update を実行してください";
  if (/log ?in|authenticat|credential|401/i.test(why))
    return "Claude Codeにログインしていません。ターミナルで claude を開き、サブスクのアカウントでログインしてください";
  return `Claude Codeがうまく動きませんでした: ${why.slice(0, 300)}`;
}
/** 子プロセスの入り口に頼みを書いて閉じる。途中で切れても失敗にしない（外枠の記録に残す） */
async function hand(stdin: { write: (text: string) => unknown; end: () => unknown }, prompt: string): Promise<void> {
  try {
    await stdin.write(prompt);
    await stdin.end();
  } catch (why) {
    console.error("Claude Codeに頼みを渡しきれなかった（先に終わった）:", String(why));
  }
}
/** Claude Codeを1回動かし、返事を待つ。うまくいかなければ、理由の文で失敗する。止められたら、子プロセスも止める。cwd は、空の作業用フォルダー */
export const askClaude = (a: Asked, where: { readonly bin: string; readonly cwd: string }): Effect.Effect<Reply, string> =>
  Effect.tryPromise({
    try: async (signal) => {
      mkdirSync(where.cwd, { recursive: true });
      const started = performance.now();
      const child = Bun.spawn([where.bin, ...claudeArgs(a)], {
        cwd: where.cwd,
        env: claudeEnv(process.env),
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        signal,
      });
      // 頼みを渡す。相手が読まずに終わると、書き込みが途中で切れる（EPIPE）。そのときも、相手の言った理由を読みに行く
      const handed = hand(child.stdin, a.prompt);
      const read = streamReader();
      const first = await readAll(child.stdout, read, started);
      const [code, err] = await Promise.all([child.exited, new Response(child.stderr).text(), handed]);
      const done = read.done();
      if (!done || done.failed || code !== 0) throw new Error(whyFailed(done?.text || err, code));
      return { text: done.text, usage: done.usage, seconds: (performance.now() - started) / 1000, first };
    },
    catch: (why) => (why instanceof Error ? why.message : String(why)),
  });
