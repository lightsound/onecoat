import { For, Show } from "solid-js";
import { Button, Field, Screen, Stack, Text } from "@ui";

export default function Login(p: any) {
  return (
    <Screen>
      <Stack h={800} align="center" justify="center"><Stack w={440} gap={24} pad={40} bg="surface" radius={24}>
        <Text size="2xl" weight={700}>{p.title}</Text><Text color="muted">{p.lead}</Text>
        <Field label="メールアドレス" value={p.mail} error={p.error} /><Field label="合言葉" value="••••••••" hint="8文字以上" /><Button>{p.go}</Button>
      </Stack></Stack>
    </Screen>
  );
}
export const cases = [
  (s: number) => ({ args: { title: "おかえりなさい", lead: "続きから始めましょう", go: "入る", mail: `user${s}@example.com` } }),
  (s: number) => ({ args: { title: "はじめまして", lead: "1分で始められます", go: "登録する", mail: `user${s}@example.com` } }),
  (s: number) => ({ args: { title: "おかえりなさい", lead: "もう一度お試しください", go: "入る", mail: `user${s}@example.com`, error: "見つかりませんでした" } }),
  (s: number) => ({ args: { title: "合言葉を作り直す", lead: "メールを送ります", go: "送る", mail: `user${s}@example.com` } }),
  (s: number) => ({ args: { title: "確認しています", lead: "少しお待ちください", go: "待っています…", mail: `user${s}@example.com` } }),
];
