import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Field, Notice, Shell, TrackRow, Stack, Text } from "@ui";
import { tracks } from "../data";
export default function Search(p) {
  return _$createComponent(Shell, {
    title: "Signal",
    now: "さがす",
    items: [
      "ホーム",
      "ライブラリ",
      "さがす",
      "作者",
      "設定"
    ],
    get children() {
      return [_$createComponent(Field, {
        label: "曲や作者の名前",
        get value() {
          return p.word;
        },
        get hint() {
          return `${p.list.length}件`;
        }
      }), _$createComponent(Show, {
        get when() {
          return p.list.length;
        },
        get fallback() {
          return _$createComponent(Notice, {
            icon: "music",
            title: "見つかりませんでした",
            body: "別の言葉で試してください",
            action: "条件を消す"
          });
        },
        get children() {
          return _$createComponent(Stack, {
            gap: 4,
            get children() {
              return [_$createComponent(Text, {
                weight: 700,
                children: "曲"
              }), _$createComponent(For, {
                get each() {
                  return p.list;
                },
                children: (t) => _$createComponent(TrackRow, { track: t })
              })];
            }
          });
        }
      })];
    }
  });
}
export const cases = [
  (s) => ({ args: {
    word: "orbit",
    list: tracks(7, s + 0)
  } }),
  (s) => ({ args: {
    word: "夜",
    list: tracks(3, s + 1)
  } }),
  (s) => ({ args: {
    word: "zzz",
    list: tracks(0, s + 2)
  } }),
  (s) => ({ args: {
    word: "a",
    list: tracks(7, s + 3)
  } }),
  (s) => ({ args: {
    word: "Kei",
    list: tracks(1, s + 4)
  } })
];
