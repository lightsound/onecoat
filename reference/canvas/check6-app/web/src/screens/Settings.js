import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Button, Field, Shell, Stack, Text } from "@ui";
import { people } from "../data";
export default function Settings(p) {
  return _$createComponent(Shell, {
    title: "Signal",
    now: "設定",
    items: [
      "ホーム",
      "ライブラリ",
      "さがす",
      "作者",
      "設定"
    ],
    get children() {
      return [_$createComponent(Text, {
        size: "2xl",
        weight: 700,
        children: "設定"
      }), _$createComponent(Stack, {
        gap: 16,
        w: 560,
        get children() {
          return [
            _$createComponent(Field, {
              label: "表示する名前",
              get value() {
                return p.name;
              },
              hint: "ほかの人にも見えます",
              get error() {
                return p.nameError;
              }
            }),
            _$createComponent(Field, {
              label: "メールアドレス",
              get value() {
                return p.mail;
              },
              get error() {
                return p.mailError;
              },
              hint: "お知らせが届きます"
            }),
            _$createComponent(Field, {
              label: "ひとこと",
              get value() {
                return p.note;
              },
              hint: "80文字まで"
            }),
            _$createComponent(Stack, {
              dir: "row",
              gap: 12,
              get children() {
                return [_$createComponent(Button, { get children() {
                  return p.saving ? "保存しています…" : "保存する";
                } }), _$createComponent(Button, {
                  variant: "soft",
                  children: "元に戻す"
                })];
              }
            })
          ];
        }
      })];
    }
  });
}
export const cases = [
  (s) => ({ args: {
    name: people[s],
    mail: `user${s}@example.com`,
    note: "音楽と散歩"
  } }),
  (s) => ({ args: {
    name: "",
    mail: `user${s}@example.com`,
    note: "",
    nameError: "名前を入れてください"
  } }),
  (s) => ({ args: {
    name: people[s + 1],
    mail: "abc",
    note: "",
    mailError: "形が正しくありません"
  } }),
  (s) => ({ args: {
    name: people[s + 2],
    mail: `user${s}@example.com`,
    note: "保存中の様子",
    saving: true
  } }),
  (s) => ({ args: {
    name: "とても長い名前".repeat(s + 1),
    mail: `user${s}@example.com`,
    note: "あ".repeat(60)
  } })
];
