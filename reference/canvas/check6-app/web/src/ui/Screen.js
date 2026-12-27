import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<main data-f=ui/Screen class=screen>`);
import { px } from "./types";
import"./tokens.css";
import"./Screen.css";
export function Screen(p) {
  var _el$ = _tmpl$();
  _$insert(_el$, () => {
    return p.children;
  });
  _$effect(() => {
    return {
      e: px(p.w ?? 1200),
      t: px(p.h ?? 800)
    };
  }, ({ e, t }, _p$) => {
    e !== _p$?.e && _$setStyleProperty(_el$, "width", e);
    t !== _p$?.t && _$setStyleProperty(_el$, "height", t);
  });
  return _el$;
}
