import { Effect } from "effect";
/** にせのAI。本物では claude -p を子プロセスで動かす */
export const answer = (text: string) =>
  Effect.succeed({ said: `**${text}** を直しました。\n\n- 変えた部品: \`Button\`\n- 使っている画面: 3枚`, screens: ["Bracket"] }).pipe(
    Effect.delay("20 millis"),
  );
