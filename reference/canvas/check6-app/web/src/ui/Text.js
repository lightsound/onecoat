import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { readShallow as _$readShallow } from "@solidjs/web";
import { className as _$className } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<span data-f=ui/Text>`);
import { color, px } from "./types";
import"./Text.css";
const sizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 26,
  "2xl": 36,
  display: 64
};
export function Text(p) {
  var _el$ = _tmpl$();
  _$insert(_el$, () => {
    return p.children;
  });
  _$effect(() => {
    return {
      e: _$readShallow(p.truncate ? "truncate" : undefined),
      t: px(sizes[p.size ?? "md"]),
      a: p.size === "display" ? 1.12 : 1.4,
      o: p.size === "display" ? "-0.03em" : undefined,
      i: p.weight ?? 400,
      n: color(p.color ?? "text"),
      s: p.mono ? "tabular-nums" : undefined
    };
  }, ({ e, t, a, o, i, n, s }, _p$) => {
    _$className(_el$, e, _p$?.e);
    t !== _p$?.t && _$setStyleProperty(_el$, "font-size", t);
    a !== _p$?.a && _$setStyleProperty(_el$, "line-height", a);
    o !== _p$?.o && _$setStyleProperty(_el$, "letter-spacing", o);
    i !== _p$?.i && _$setStyleProperty(_el$, "font-weight", i);
    n !== _p$?.n && _$setStyleProperty(_el$, "color", n);
    s !== _p$?.s && _$setStyleProperty(_el$, "font-variant-numeric", s);
  });
  return _el$;
}
