import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=screens/Profile style="display:grid;grid-template-columns:repeat(6, 1fr);gap:18px">`);
import { For, Show } from "solid-js";
import { Avatar, Badge, Button, Cover, Screen, Stack, Text } from "@ui";
import { people, tracks } from "../data";
export default function Profile(p) {
  return _$createComponent(Screen, { get children() {
    return _$createComponent(Stack, {
      pad: 48,
      gap: 32,
      get children() {
        return [
          _$createComponent(Stack, {
            dir: "row",
            gap: 24,
            get children() {
              return [
                _$createComponent(Avatar, {
                  get name() {
                    return p.name;
                  },
                  get seed() {
                    return p.seed;
                  },
                  size: 132
                }),
                _$createComponent(Stack, {
                  grow: true,
                  gap: 8,
                  get children() {
                    return [_$createComponent(Text, {
                      size: "display",
                      weight: 700,
                      truncate: true,
                      get children() {
                        return p.name;
                      }
                    }), _$createComponent(Stack, {
                      dir: "row",
                      gap: 8,
                      get children() {
                        return [_$createComponent(Badge, {
                          tone: "plain",
                          get children() {
                            return [_$memo(() => {
                              return p.fans;
                            }), " 人がフォロー中"];
                          }
                        }), _$createComponent(Show, {
                          get when() {
                            return p.pro;
                          },
                          get children() {
                            return _$createComponent(Badge, {
                              tone: "good",
                              children: "認証ずみ"
                            });
                          }
                        })];
                      }
                    })];
                  }
                }),
                _$createComponent(Button, {
                  get variant() {
                    return p.follow ? "soft" : "solid";
                  },
                  get children() {
                    return p.follow ? "フォロー中" : "フォローする";
                  }
                })
              ];
            }
          }),
          _$createComponent(Text, {
            size: "xl",
            weight: 700,
            children: "作品"
          }),
          (() => {
            var _el$ = _tmpl$();
            _$insert(_el$, _$createComponent(For, {
              get each() {
                return p.list;
              },
              children: (t) => _$createComponent(Stack, {
                gap: 4,
                get children() {
                  return [_$createComponent(Cover, {
                    get seed() {
                      return t.seed;
                    },
                    w: 165,
                    h: 165,
                    radius: 12
                  }), _$createComponent(Text, {
                    size: "sm",
                    truncate: true,
                    get children() {
                      return t.title;
                    }
                  })];
                }
              })
            }));
            return _el$;
          })()
        ];
      }
    });
  } });
}
export const cases = [
  (s) => ({ args: {
    name: people[(s + 0) % 8],
    seed: s * 5 + 0,
    fans: (s + 0) * 317 % 9000,
    pro: false,
    follow: false,
    list: tracks(12, s + 0)
  } }),
  (s) => ({ args: {
    name: people[(s + 1) % 8],
    seed: s * 5 + 1,
    fans: (s + 1) * 317 % 9000,
    pro: true,
    follow: false,
    list: tracks(6, s + 1)
  } }),
  (s) => ({ args: {
    name: people[(s + 2) % 8],
    seed: s * 5 + 2,
    fans: (s + 2) * 317 % 9000,
    pro: false,
    follow: false,
    list: tracks(3, s + 2)
  } }),
  (s) => ({ args: {
    name: people[(s + 3) % 8],
    seed: s * 5 + 3,
    fans: (s + 3) * 317 % 9000,
    pro: true,
    follow: true,
    list: tracks(12, s + 3)
  } }),
  (s) => ({ args: {
    name: people[(s + 4) % 8],
    seed: s * 5 + 4,
    fans: (s + 4) * 317 % 9000,
    pro: false,
    follow: true,
    list: tracks(8, s + 4)
  } })
];
