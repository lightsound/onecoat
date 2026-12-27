import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Bars, Shell, Stack, Text } from "@ui";
import { yen } from "../data";
export default function Stats(p) {
  return _$createComponent(Shell, {
    title: "Shop",
    now: "売上",
    items: [
      "注文",
      "商品",
      "お客さま",
      "在庫",
      "発送",
      "売上",
      "設定"
    ],
    get children() {
      return [
        _$createComponent(Stack, {
          dir: "row",
          justify: "between",
          get children() {
            return [_$createComponent(Text, {
              size: "2xl",
              weight: 700,
              get children() {
                return p.title;
              }
            }), _$createComponent(Text, {
              size: "sm",
              color: "muted",
              mono: true,
              get children() {
                return ["更新 ", _$memo(() => {
                  return new Date().toLocaleTimeString("ja-JP");
                })];
              }
            })];
          }
        }),
        _$createComponent(Stack, {
          dir: "row",
          gap: 16,
          align: "stretch",
          get children() {
            return _$createComponent(For, {
              each: [
                "売上",
                "注文",
                "平均"
              ],
              children: (t, i) => _$createComponent(Stack, {
                grow: true,
                pad: 24,
                gap: 4,
                bg: "surface",
                radius: 12,
                get children() {
                  return [_$createComponent(Text, {
                    size: "sm",
                    color: "muted",
                    children: t
                  }), _$createComponent(Text, {
                    size: "2xl",
                    weight: 700,
                    mono: true,
                    get children() {
                      return yen(p.seed * 3 + i());
                    }
                  })];
                }
              })
            });
          }
        }),
        _$createComponent(Stack, {
          pad: 24,
          gap: 16,
          bg: "surface",
          radius: 12,
          get children() {
            return [_$createComponent(Text, {
              weight: 700,
              children: "日ごとの売上"
            }), _$createComponent(Bars, {
              get seed() {
                return p.seed;
              },
              get count() {
                return p.count;
              },
              h: 360
            })];
          }
        })
      ];
    }
  });
}
export const cases = [
  (s) => ({ args: {
    title: "今月",
    seed: s * 5 + 1,
    count: 30
  } }),
  (s) => ({ args: {
    title: "先月",
    seed: s * 5 + 2,
    count: 31
  } }),
  (s) => ({ args: {
    title: "今週",
    seed: s * 5 + 3,
    count: 7
  } }),
  (s) => ({ args: {
    title: "3か月",
    seed: s * 5 + 4,
    count: 13
  } }),
  (s) => ({ args: {
    title: "今年",
    seed: s * 5 + 5,
    count: 12
  } })
];
