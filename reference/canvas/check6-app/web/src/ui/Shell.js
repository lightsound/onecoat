import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { For } from "solid-js";
import { Screen } from "./Screen";
import { Stack } from "./Stack";
import { Text } from "./Text";
export function Shell(p) {
  return _$createComponent(Screen, { get children() {
    return _$createComponent(Stack, {
      dir: "row",
      align: "stretch",
      h: 800,
      get children() {
        return [_$createComponent(Stack, {
          w: 210,
          pad: 24,
          gap: 16,
          bg: "raised",
          get children() {
            return [_$createComponent(Text, {
              size: "lg",
              weight: 700,
              get children() {
                return p.title;
              }
            }), _$createComponent(For, {
              get each() {
                return p.items;
              },
              children: (t) => _$createComponent(Text, {
                get weight() {
                  return t === p.now ? 700 : 400;
                },
                get color() {
                  return t === p.now ? "accent" : "text";
                },
                children: t
              })
            })];
          }
        }), _$createComponent(Stack, {
          grow: true,
          pad: 32,
          gap: 24,
          get children() {
            return p.children;
          }
        })];
      }
    });
  } });
}
