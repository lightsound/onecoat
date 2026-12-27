import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=ui/Bars style="display:flex;align-items:flex-end;gap:6px;border-bottom:1px solid var(--line)">`);
var _tmpl$2 = _$template(`<span data-f=ui/Bars style="flex:1;border-radius:5px 5px 0 0">`);
import { For } from "solid-js";
import { random } from "./types";
export function Bars(p) {
  const list = () => {
    const r = random(p.seed * 131);
    return Array.from({ length: p.count }, () => 0.15 + 0.85 * r());
  };
  var _el$ = _tmpl$();
  _$insert(_el$, _$createComponent(For, {
    get each() {
      return list();
    },
    children: (v, i) => (() => {
      var _el$2 = _tmpl$2();
      _$effect(() => {
        return {
          e: `${Math.round(v * 100)}%`,
          t: i() === p.count - 1 ? "var(--accent)" : "var(--art4)"
        };
      }, ({ e, t }, _p$) => {
        e !== _p$?.e && _$setStyleProperty(_el$2, "height", e);
        t !== _p$?.t && _$setStyleProperty(_el$2, "background", t);
      });
      return _el$2;
    })()
  }));
  _$effect(() => `${p.h}px`, (_v$) => {
    _$setStyleProperty(_el$, "height", _v$);
  });
  return _el$;
}
