import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Avatar, Badge, IconButton, Shell, Stack, Text } from "@ui";
import { people } from "../data";
const words = [
  "写真を送りました",
  "明日の打ち合わせの件です",
  "注文を確認しました",
  "ありがとうございます",
  "新しい曲を公開しました"
];
export default function Inbox(p) {
  return _$createComponent(Shell, {
    title: "Signal",
    now: "ホーム",
    items: [
      "ホーム",
      "ライブラリ",
      "さがす",
      "作者",
      "設定"
    ],
    get children() {
      return [_$createComponent(Stack, {
        dir: "row",
        justify: "between",
        get children() {
          return [_$createComponent(Text, {
            size: "2xl",
            weight: 700,
            children: "お知らせ"
          }), _$createComponent(IconButton, {
            icon: "alert",
            label: "設定"
          })];
        }
      }), _$createComponent(For, {
        get each() {
          return Array.from({ length: p.n }, (_, i) => i + p.seed);
        },
        children: (k) => _$createComponent(Stack, {
          dir: "row",
          gap: 16,
          get children() {
            return [
              _$createComponent(Avatar, {
                get name() {
                  return people[k % 8];
                },
                seed: k
              }),
              _$createComponent(Stack, {
                grow: true,
                get children() {
                  return [_$createComponent(Text, {
                    weight: 600,
                    get children() {
                      return people[k % 8];
                    }
                  }), _$createComponent(Text, {
                    size: "sm",
                    color: "muted",
                    get children() {
                      return words[k % 5];
                    }
                  })];
                }
              }),
              _$createComponent(Show, {
                get when() {
                  return (k + p.seed) % 3 === 0;
                },
                get children() {
                  return _$createComponent(Badge, {
                    tone: "wait",
                    children: "未読"
                  });
                }
              })
            ];
          }
        })
      })];
    }
  });
}
export const cases = [
  (s) => ({ args: {
    n: 9,
    seed: s * 4 + 0
  } }),
  (s) => ({ args: {
    n: 5,
    seed: s * 4 + 1
  } }),
  (s) => ({ args: {
    n: 2,
    seed: s * 4 + 2
  } }),
  (s) => ({ args: {
    n: 9,
    seed: s * 4 + 3
  } }),
  (s) => ({ args: {
    n: 7,
    seed: s * 4 + 4
  } })
];
