import { template as _$template } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=ui/Skeleton class=skeleton>`);
import { px } from "./types";
import"./Skeleton.css";
export function Skeleton(p) {
  var _el$ = _tmpl$();
  _$effect(() => {
    return {
      e: p.w === undefined ? "100%" : px(p.w),
      t: px(p.h),
      a: px(p.radius ?? 8)
    };
  }, ({ e, t, a }, _p$) => {
    e !== _p$?.e && _$setStyleProperty(_el$, "width", e);
    t !== _p$?.t && _$setStyleProperty(_el$, "height", t);
    a !== _p$?.a && _$setStyleProperty(_el$, "border-radius", a);
  });
  return _el$;
}
