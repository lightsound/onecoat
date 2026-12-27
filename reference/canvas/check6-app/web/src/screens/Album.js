import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Button, Cover, Stack, Screen, Text, TrackRow } from "@ui";
import { track, tracks } from "../data";
export default function Album(p) {
  return _$createComponent(Screen, { get children() {
    return _$createComponent(Stack, {
      dir: "row",
      align: "stretch",
      gap: 40,
      pad: 48,
      h: 800,
      get children() {
        return [_$createComponent(Stack, {
          w: 420,
          gap: 16,
          get children() {
            return [
              _$createComponent(Cover, {
                get seed() {
                  return p.head.seed;
                },
                w: 420,
                h: 420,
                radius: 24
              }),
              _$createComponent(Text, {
                size: "2xl",
                weight: 700,
                get children() {
                  return p.head.title;
                }
              }),
              _$createComponent(Text, {
                size: "lg",
                color: "muted",
                get children() {
                  return p.head.artist;
                }
              }),
              _$createComponent(Stack, {
                dir: "row",
                gap: 12,
                get children() {
                  return [_$createComponent(Button, { children: "再生する" }), _$createComponent(Button, {
                    variant: "soft",
                    children: "保存"
                  })];
                }
              })
            ];
          }
        }), _$createComponent(Stack, {
          grow: true,
          get children() {
            return _$createComponent(For, {
              get each() {
                return p.list;
              },
              children: (t) => _$createComponent(TrackRow, { track: t })
            });
          }
        })];
      }
    });
  } });
}
export const cases = [
  (s) => ({ args: {
    head: track(s * 5 + 0),
    list: tracks(9, s + 0)
  } }),
  (s) => ({ args: {
    head: track(s * 5 + 1),
    list: tracks(6, s + 1)
  } }),
  (s) => ({ args: {
    head: track(s * 5 + 2),
    list: tracks(3, s + 2)
  } }),
  (s) => ({ args: {
    head: track(s * 5 + 3),
    list: tracks(10, s + 3)
  } }),
  (s) => ({ args: {
    head: track(s * 5 + 4),
    list: tracks(1, s + 4)
  } })
];
