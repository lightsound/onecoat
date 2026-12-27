import { For, Show } from "solid-js";
import { Button, Field, Shell, Stack, Text } from "@ui";
import { people } from "../data";
export default function Settings(p: any) {
  return (
    <Shell title="Signal" now="設定" items={["ホーム", "ライブラリ", "さがす", "作者", "設定"]}>
      <Text size="2xl" weight={700}>設定</Text>
      <Stack gap={16} w={560}>
        <Field label="表示する名前" value={p.name} hint="ほかの人にも見えます" error={p.nameError} />
        <Field label="メールアドレス" value={p.mail} error={p.mailError} hint="お知らせが届きます" />
        <Field label="ひとこと" value={p.note} hint="80文字まで" />
        <Stack dir="row" gap={12}><Button>{p.saving ? "保存しています…" : "保存する"}</Button><Button variant="soft">元に戻す</Button></Stack>
      </Stack>
    </Shell>
  );
}
export const cases = [
  (s: number) => ({ args: { name: people[s], mail: `user${s}@example.com`, note: "音楽と散歩" } }),
  (s: number) => ({ args: { name: "", mail: `user${s}@example.com`, note: "", nameError: "名前を入れてください" } }),
  (s: number) => ({ args: { name: people[s + 1], mail: "abc", note: "", mailError: "形が正しくありません" } }),
  (s: number) => ({ args: { name: people[s + 2], mail: `user${s}@example.com`, note: "保存中の様子", saving: true } }),
  (s: number) => ({ args: { name: "とても長い名前".repeat(s + 1), mail: `user${s}@example.com`, note: "あ".repeat(60) } }),
];
