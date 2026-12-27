import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=screens/Library style="display:grid;grid-template-columns:repeat(5, 1fr);gap:20px">`);
import { For, Show } from "solid-js";
import { Cover, IconButton, Shell, Stack, Text } from "@ui";
import { tracks } from "../data";
export default function Library(p) {
  return _$createComponent(Shell, {
    title: "Signal",
    now: "ライブラリ",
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
            get children() {
              return p.title;
            }
          }), _$createComponent(IconButton, {
            icon: "list",
            label: "並べ替え",
            variant: "soft"
          })];
        }
      }), (() => {
        var _el$ = _tmpl$();
        _$insert(_el$, _$createComponent(For, {
          get each() {
            return p.list;
          },
          children: (t) => _$createComponent(Stack, {
            gap: 4,
            get children() {
              return [
                _$createComponent(Cover, {
                  get seed() {
                    return t.seed;
                  },
                  w: 165,
                  h: 165,
                  radius: 12
                }),
                _$createComponent(Text, {
                  weight: 600,
                  truncate: true,
                  get children() {
                    return t.title;
                  }
                }),
                _$createComponent(Text, {
                  size: "sm",
                  color: "muted",
                  truncate: true,
                  get children() {
                    return t.artist;
                  }
                })
              ];
            }
          })
        }));
        return _el$;
      })()];
    }
  });
}
export const cases = [
  (s) => ({ args: {
    title: "すべて",
    list: tracks(15, s + 0)
  } }),
  (s) => ({ args: {
    title: "お気に入り",
    list: tracks(10, s + 1)
  } }),
  (s) => ({ args: {
    title: "最近きいた",
    list: tracks(15, s + 2)
  } }),
  (s) => ({ args: {
    title: "ダウンロード済み",
    list: tracks(5, s + 3)
  } }),
  (s) => ({ args: {
    title: "プレイリスト",
    list: tracks(3, s + 4)
  } })
];
