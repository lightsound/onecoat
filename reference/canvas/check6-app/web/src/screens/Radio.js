import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { For, Show } from "solid-js";
import { Cover, IconButton, Meter, Screen, Stack, Text, Waveform } from "@ui";
import { track } from "../data";
export default function Radio(p) {
  return _$createComponent(Screen, { get children() {
    return _$createComponent(Stack, {
      h: 800,
      pad: 64,
      justify: "between",
      get children() {
        return [
          _$createComponent(Stack, {
            dir: "row",
            gap: 32,
            get children() {
              return [_$createComponent(Cover, {
                get seed() {
                  return p.now.seed;
                },
                w: 320,
                h: 320,
                radius: 24
              }), _$createComponent(Stack, {
                grow: true,
                gap: 8,
                get children() {
                  return [
                    _$createComponent(Text, {
                      color: "accent",
                      weight: 700,
                      get children() {
                        return p.live ? "放送中" : "録音";
                      }
                    }),
                    _$createComponent(Text, {
                      size: "display",
                      weight: 700,
                      get children() {
                        return p.now.title;
                      }
                    }),
                    _$createComponent(Text, {
                      size: "lg",
                      color: "muted",
                      get children() {
                        return p.now.artist;
                      }
                    }),
                    _$createComponent(Show, {
                      get when() {
                        return p.live;
                      },
                      get children() {
                        return _$createComponent(Meter, { count: 16 });
                      }
                    })
                  ];
                }
              })];
            }
          }),
          _$createComponent(Waveform, {
            get seed() {
              return p.now.seed;
            },
            get seconds() {
              return p.now.seconds;
            },
            get position() {
              return p.at;
            },
            h: 160
          }),
          _$createComponent(Stack, {
            dir: "row",
            justify: "center",
            gap: 24,
            get children() {
              return [
                _$createComponent(IconButton, {
                  icon: "previous",
                  label: "前"
                }),
                _$createComponent(IconButton, {
                  get icon() {
                    return p.live ? "pause" : "play";
                  },
                  label: "再生",
                  size: "lg",
                  variant: "solid"
                }),
                _$createComponent(IconButton, {
                  icon: "next",
                  label: "次"
                })
              ];
            }
          })
        ];
      }
    });
  } });
}
export const cases = [
  (s) => ({ args: {
    now: track(s * 5 + 0),
    live: true,
    at: 20 + s * 9
  } }),
  (s) => ({ args: {
    now: track(s * 5 + 1),
    live: true,
    at: 90 + s * 9
  } }),
  (s) => ({ args: {
    now: track(s * 5 + 2),
    live: true,
    at: 140 + s * 9
  } }),
  (s) => ({ args: {
    now: track(s * 5 + 3),
    live: false,
    at: 0 + s * 9
  } }),
  (s) => ({ args: {
    now: track(s * 5 + 4),
    live: false,
    at: 60 + s * 9
  } })
];
