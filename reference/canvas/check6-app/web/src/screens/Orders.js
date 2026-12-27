import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=screens/Orders style="height:650px;overflow:hidden;background:var(--surface);border-radius:14px;box-shadow:0 6px 24px rgb(0 0 0 / .12)">`);
var _tmpl$2 = _$template(`<div data-f=screens/Orders style="display:grid;grid-template-columns:80px 1fr 130px 70px 110px 100px 90px;gap:12px;align-items:center;padding:9px 18px;border-bottom:1px solid var(--line)"><!><!><!><!><!><!><!>`);
import { For, Show } from "solid-js";
import { Badge, Button, Shell, Stack, Text } from "@ui";
import { shops, yen } from "../data";
const tone = {
  発送済み: "good",
  準備中: "wait",
  入金待ち: "bad"
};
const list = (s, only) => Array.from({ length: 60 }, (_, i) => ({
  id: 10480 - i - s * 60,
  name: shops[(i * 5 + s) % 7],
  date: `2026-12-${String(23 - i % 22).padStart(2, "0")}`,
  n: (i * 3 + s) % 9 + 1,
  state: only ?? [
    "発送済み",
    "準備中",
    "入金待ち"
  ][(i + s) % 3]
}));
export default function Orders(p) {
  return _$createComponent(Shell, {
    title: "Shop",
    now: "注文",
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
      return [_$createComponent(Stack, {
        dir: "row",
        justify: "between",
        get children() {
          return [_$createComponent(Text, {
            size: "2xl",
            weight: 700,
            children: "注文一覧"
          }), _$createComponent(Button, { children: "書き出す" })];
        }
      }), (() => {
        var _el$ = _tmpl$();
        _$insert(_el$, (() => {
          var _c$ = _$memo(() => {
            return p.rows.length > 0;
          });
          return () => {
            return _c$() ? _$createComponent(For, {
              get each() {
                return p.rows;
              },
              children: (r) => (() => {
                var _el$2 = _tmpl$2();
                var _el$3 = _el$2.firstChild;
                var _el$4 = _el$3.nextSibling;
                var _el$5 = _el$4.nextSibling;
                var _el$6 = _el$5.nextSibling;
                var _el$7 = _el$6.nextSibling;
                var _el$8 = _el$7.nextSibling;
                var _el$9 = _el$8.nextSibling;
                _$insert(_el$2, _$createComponent(Text, {
                  mono: true,
                  get children() {
                    return ["#", _$memo(() => {
                      return r.id;
                    })];
                  }
                }), _el$3);
                _$insert(_el$2, _$createComponent(Text, {
                  weight: 600,
                  truncate: true,
                  get children() {
                    return r.name;
                  }
                }), _el$4);
                _$insert(_el$2, _$createComponent(Text, {
                  color: "muted",
                  mono: true,
                  get children() {
                    return r.date;
                  }
                }), _el$5);
                _$insert(_el$2, _$createComponent(Text, { get children() {
                  return [_$memo(() => {
                    return r.n;
                  }), " 点"];
                } }), _el$6);
                _$insert(_el$2, _$createComponent(Text, {
                  mono: true,
                  get children() {
                    return yen(r.id);
                  }
                }), _el$7);
                _$insert(_el$2, _$createComponent(Badge, {
                  get tone() {
                    return tone[r.state];
                  },
                  get children() {
                    return r.state;
                  }
                }), _el$8);
                _$insert(_el$2, _$createComponent(Button, {
                  variant: "soft",
                  children: "開く"
                }), _el$9);
                return _el$2;
              })()
            }) : _$createComponent(Stack, {
              pad: 48,
              get children() {
                return _$createComponent(Text, {
                  color: "muted",
                  children: "注文はまだありません"
                });
              }
            });
          };
        })());
        return _el$;
      })()];
    }
  });
}
export const cases = [
  (s) => ({ args: { rows: list(s) } }),
  (s) => ({ args: { rows: list(s, "準備中") } }),
  (s) => ({ args: { rows: list(s, "入金待ち") } }),
  (s) => ({ args: { rows: list(s).slice(0, 4) } }),
  (s) => ({ args: { rows: s ? list(s + 9) : [] } })
];
