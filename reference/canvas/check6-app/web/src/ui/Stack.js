import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=ui/Stack style=display:flex;min-width:0;min-height:0>`);
import { color, px } from "./types";
const flex = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
  between: "space-between"
};
export function Stack(p) {
  var _el$ = _tmpl$();
  _$insert(_el$, () => {
    return p.children;
  });
  _$effect(() => {
    return {
      e: p.dir === "row" ? "row" : "column",
      t: px(p.gap ?? 0),
      a: px(p.pad ?? 0),
      o: flex[p.align ?? (p.dir === "row" ? "center" : "stretch")],
      i: flex[p.justify ?? "start"],
      n: p.grow ? "1 1 0" : "0 0 auto",
      s: px(p.w),
      h: px(p.h),
      r: color(p.bg),
      d: px(p.radius)
    };
  }, ({ e, t, a, o, i, n, s, h, r, d }, _p$) => {
    e !== _p$?.e && _$setStyleProperty(_el$, "flex-direction", e);
    t !== _p$?.t && _$setStyleProperty(_el$, "gap", t);
    a !== _p$?.a && _$setStyleProperty(_el$, "padding", a);
    o !== _p$?.o && _$setStyleProperty(_el$, "align-items", o);
    i !== _p$?.i && _$setStyleProperty(_el$, "justify-content", i);
    n !== _p$?.n && _$setStyleProperty(_el$, "flex", n);
    s !== _p$?.s && _$setStyleProperty(_el$, "width", s);
    h !== _p$?.h && _$setStyleProperty(_el$, "height", h);
    r !== _p$?.r && _$setStyleProperty(_el$, "background", r);
    d !== _p$?.d && _$setStyleProperty(_el$, "border-radius", d);
  });
  return _el$;
}
