// AIに頼む所。ふだん（確かめ、試し）は、にせのAI。ONECOAT_AI=claude のときだけ、本物のClaude Codeに頼む（4番）。
import { Effect } from "effect";
import { NOTHING, type Around } from "../rules/around";
import { fixPrompt, PROMPT_VERSION, readReply, SETTINGS, type Seen } from "../rules/ask";
import type { Usage } from "../rules/notes";
import { askClaude, findClaude } from "./claude";
import type { Answer } from "./fix";
/** 「AをBに」の形の頼みなら、指した所から下で最初に A のある行を、短い命令で直す。ほかは、直せないと言う */
function commands(text: string, shown: Seen): string {
  const m = text.match(/「(.+?)」を「(.*?)」に/);
  const lines = shown.view.split("\n");
  const from = lines.findIndex((l) => l.startsWith(`${shown.name}|`));
  const hit = m && lines.slice(Math.max(0, from)).find((l) => l.slice(l.indexOf("|") + 1).includes(m[1] ?? ""));
  return m && hit ? `FILE ${shown.file}\nSET ${hit.slice(0, hit.indexOf("|"))} \`${m[1]}\` => \`${m[2]}\`` : "";
}
/** にせのAI。shown があれば、短い命令も返す */
const standIn = (text: string, shown?: Seen): Effect.Effect<Answer> =>
  Effect.succeed({
    // 指した所があるときは、本当に変えるファイルの名前を言う。無いときは、見本の文
    said: shown
      ? `**${text}** を直しました。\n\n- 変えたファイル: \`${shown.file}\``
      : `**${text}** を直しました。\n\n- 変えた部品: \`Button\`\n- 使っている画面: 3枚`,
    screens: ["Bracket"],
    commands: shown ? commands(text, shown) : "",
    meta: { ai: "stand-in", model: "-", effort: "-", prompt: "-", seconds: 0, usage: null },
  }).pipe(
    // 「ゆっくり」で始まる頼みは、30秒かかるふりをする（止めるボタンの確かめ用）
    Effect.delay(text.startsWith("ゆっくり") ? "30 seconds" : "20 millis"),
  );
/** 本物のClaude Code。指した所があるときだけ直す。うまくいかないときは、失敗にせず、stop に理由を入れて返す */
const plus = (a: Usage, b: Usage): Usage => ({
  input: a.input + b.input,
  cacheWrite: a.cacheWrite + b.cacheWrite,
  cacheRead: a.cacheRead + b.cacheRead,
  output: a.output + b.output,
});
/** まわりを集める係。want は、AIが名指ししたファイル（無ければ空） */
export type Near = (want: readonly string[]) => Around;
const real = (text: string, shown: Seen | undefined, problem: string | null, cwd: string, near: Near): Effect.Effect<Answer> => {
  const { model, effort, retry } = SETTINGS.fix;
  const used = problem === null ? effort : retry;
  const none = (stop: string, usage: Usage | null = null): Answer => ({
    said: "",
    screens: [],
    commands: "",
    stop,
    meta: { ai: "claude", model, effort: used, prompt: PROMPT_VERSION, seconds: 0, usage },
  });
  if (!shown) return Effect.succeed(none("まだ、指した所への頼みだけを直せます。画面の1か所を押して指してから、頼んでください"));
  const bin = findClaude(process.env);
  if (bin === null) return Effect.succeed(none("Claude Codeが見つかりません。ターミナルで claude が動くか確かめてください"));
  const ask = (want: readonly string[]) => askClaude({ ...fixPrompt(text, shown, problem, near(want)), model, effort: used }, { bin, cwd });
  return Effect.gen(function* () {
    const first = yield* ask([]);
    const wants = readReply(first.text);
    // 足りないとき: AIが見たい物を名指しし、1回だけ足して頼み直す（19番）
    if (!("need" in wants)) return { read: wants, usage: first.usage };
    const second = yield* ask(wants.need);
    return { read: readReply(second.text), usage: plus(first.usage, second.usage) };
  }).pipe(
    Effect.map(({ read, usage }): Answer => {
      if ("question" in read) return none(`AIからの質問: ${read.question}`, usage);
      if ("need" in read) return none("AIが、見たいファイルを2回たずねたので、止めました。頼み方を変えて、もう一度頼んでください", usage);
      return { ...none("", usage), said: `**${text}** を直しました。\n\n- 変えたファイル: \`${shown.file}\``, commands: read.commands, stop: undefined };
    }),
    Effect.catch((why) => Effect.succeed(none(why))),
  );
};
/**
 * AIに頼む。cwd は、Claude Codeを動かす空のフォルダー（無ければ、いつもにせのAI）。かかった秒数を、記録用に添える。
 * near は、指した部品のまわりを集める係（19番）。本物のAIに頼むときだけ呼ぶ（にせのAIは読まないので、集めない）。AIが見たい物を名指ししたら、それを足して、もう1回だけ呼ぶ
 */
export const answer = (text: string, shown?: Seen, problem: string | null = null, cwd = "", near: Near = () => NOTHING): Effect.Effect<Answer> =>
  Effect.suspend(() => {
    const started = performance.now();
    const asked = process.env["ONECOAT_AI"] === "claude" && cwd !== "" ? real(text, shown, problem, cwd, near) : standIn(text, shown);
    return Effect.map(asked, (a) => (a.meta ? { ...a, meta: { ...a.meta, seconds: (performance.now() - started) / 1000 } } : a));
  });
