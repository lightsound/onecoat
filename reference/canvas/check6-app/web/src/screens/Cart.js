import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Button, Cover, Notice, Screen, Stack, Text } from "@ui";
import { shops, yen } from "../data";
export default function Cart(p) {
  return _$createComponent(Screen, { get children() {
    return _$createComponent(Stack, {
      dir: "row",
      align: "stretch",
      gap: 32,
      pad: 48,
      h: 800,
      get children() {
        return [_$createComponent(Stack, {
          grow: true,
          gap: 16,
          get children() {
            return [_$createComponent(Text, {
              size: "2xl",
              weight: 700,
              children: "カート"
            }), _$createComponent(Show, {
              get when() {
                return p.n > 0;
              },
              get fallback() {
                return _$createComponent(Notice, {
                  icon: "alert",
                  title: "カートは空です",
                  body: "気になる品を入れてみましょう",
                  action: "品を見る"
                });
              },
              get children() {
                return _$createComponent(For, {
                  get each() {
                    return Array.from({ length: p.n }, (_, i) => i + p.seed);
                  },
                  children: (k) => _$createComponent(Stack, {
                    dir: "row",
                    gap: 16,
                    pad: 12,
                    bg: "surface",
                    radius: 12,
                    get children() {
                      return [
                        _$createComponent(Cover, {
                          seed: k + 3,
                          w: 80,
                          h: 80,
                          radius: 8
                        }),
                        _$createComponent(Stack, {
                          grow: true,
                          get children() {
                            return [_$createComponent(Text, {
                              weight: 600,
                              get children() {
                                return [
                                  _$memo(() => {
                                    return shops[k % 7];
                                  }),
                                  "の品 ",
                                  k
                                ];
                              }
                            }), _$createComponent(Text, {
                              size: "sm",
                              color: "muted",
                              children: "1点"
                            })];
                          }
                        }),
                        _$createComponent(Text, {
                          weight: 700,
                          mono: true,
                          get children() {
                            return yen(k);
                          }
                        })
                      ];
                    }
                  })
                });
              }
            })];
          }
        }), _$createComponent(Stack, {
          w: 320,
          gap: 16,
          pad: 24,
          bg: "raised",
          radius: 16,
          get children() {
            return [
              _$createComponent(Text, {
                weight: 700,
                children: "合計"
              }),
              _$createComponent(Text, {
                size: "2xl",
                weight: 700,
                mono: true,
                get children() {
                  return _$memo(() => {
                    return !!p.n;
                  })() ? yen(p.seed + p.n) : "¥0";
                }
              }),
              _$createComponent(Button, { children: "注文に進む" })
            ];
          }
        })];
      }
    });
  } });
}
export const cases = [
  (s) => ({ args: {
    n: 3,
    seed: s * 6 + 0
  } }),
  (s) => ({ args: {
    n: 1,
    seed: s * 6 + 1
  } }),
  (s) => ({ args: {
    n: 0,
    seed: s * 6 + 2
  } }),
  (s) => ({ args: {
    n: 5,
    seed: s * 6 + 3
  } }),
  (s) => ({ args: {
    n: 2,
    seed: s * 6 + 4
  } })
];
