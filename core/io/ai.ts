import { Effect } from "effect";
/** にせのAIに見せる物。名札を付けたコードと、指した行の名札 */
export type Seen = { file: string; view: string; name: string };
/** 「AをBに」の形の頼みなら、指した所から下で最初に A のある行を、短い命令で直す。ほかは、直せないと言う */
function commands(text: string, shown: Seen): string {
  const m = text.match(/「(.+?)」を「(.*?)」に/);
  const lines = shown.view.split("\n");
  const from = lines.findIndex((l) => l.startsWith(`${shown.name}|`));
  const hit = m && lines.slice(Math.max(0, from)).find((l) => l.slice(l.indexOf("|") + 1).includes(m[1] ?? ""));
  return m && hit ? `FILE ${shown.file}\nSET ${hit.slice(0, hit.indexOf("|"))} \`${m[1]}\` => \`${m[2]}\`` : "";
}
/** にせのAI。本物では claude -p を子プロセスで動かす。shown があれば、短い命令も返す */
export const answer = (text: string, shown?: Seen, _problem: string | null = null) =>
  Effect.succeed({
    // 指した所があるときは、本当に変えるファイルの名前を言う。無いときは、見本の文
    said: shown
      ? `**${text}** を直しました。\n\n- 変えたファイル: \`${shown.file}\``
      : `**${text}** を直しました。\n\n- 変えた部品: \`Button\`\n- 使っている画面: 3枚`,
    screens: ["Bracket"],
    commands: shown ? commands(text, shown) : "",
  }).pipe(
    // 「ゆっくり」で始まる頼みは、30秒かかるふりをする（止めるボタンの確かめ用）
    Effect.delay(text.startsWith("ゆっくり") ? "30 seconds" : "20 millis"),
  );
