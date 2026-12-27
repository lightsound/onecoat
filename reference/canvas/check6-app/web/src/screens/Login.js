import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Button, Field, Screen, Stack, Text } from "@ui";
export default function Login(p) {
  return _$createComponent(Screen, { get children() {
    return _$createComponent(Stack, {
      h: 800,
      align: "center",
      justify: "center",
      get children() {
        return _$createComponent(Stack, {
          w: 440,
          gap: 24,
          pad: 40,
          bg: "surface",
          radius: 24,
          get children() {
            return [
              _$createComponent(Text, {
                size: "2xl",
                weight: 700,
                get children() {
                  return p.title;
                }
              }),
              _$createComponent(Text, {
                color: "muted",
                get children() {
                  return p.lead;
                }
              }),
              _$createComponent(Field, {
                label: "メールアドレス",
                get value() {
                  return p.mail;
                },
                get error() {
                  return p.error;
                }
              }),
              _$createComponent(Field, {
                label: "合言葉",
                value: "••••••••",
                hint: "8文字以上"
              }),
              _$createComponent(Button, { get children() {
                return p.go;
              } })
            ];
          }
        });
      }
    });
  } });
}
export const cases = [
  (s) => ({ args: {
    title: "おかえりなさい",
    lead: "続きから始めましょう",
    go: "入る",
    mail: `user${s}@example.com`
  } }),
  (s) => ({ args: {
    title: "はじめまして",
    lead: "1分で始められます",
    go: "登録する",
    mail: `user${s}@example.com`
  } }),
  (s) => ({ args: {
    title: "おかえりなさい",
    lead: "もう一度お試しください",
    go: "入る",
    mail: `user${s}@example.com`,
    error: "見つかりませんでした"
  } }),
  (s) => ({ args: {
    title: "合言葉を作り直す",
    lead: "メールを送ります",
    go: "送る",
    mail: `user${s}@example.com`
  } }),
  (s) => ({ args: {
    title: "確認しています",
    lead: "少しお待ちください",
    go: "待っています…",
    mail: `user${s}@example.com`
  } })
];
