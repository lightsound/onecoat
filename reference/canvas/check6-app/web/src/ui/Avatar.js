import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<span data-f=ui/Avatar aria-hidden=true style=border-radius:50%;display:grid;place-items:center;flex:none;color:#fff;font-weight:700>`);
export function Avatar(p) {
  var _el$ = _tmpl$();
  _$insert(_el$, () => {
    return [...p.name][0];
  });
  _$effect(() => {
    return {
      e: `${p.size ?? 44}px`,
      t: `${p.size ?? 44}px`,
      a: `${(p.size ?? 44) * 0.42}px`,
      o: `linear-gradient(135deg, hsl(${p.seed * 47 % 360} 45% 48%), hsl(${p.seed * 83 % 360} 45% 32%))`
    };
  }, ({ e, t, a, o }, _p$) => {
    e !== _p$?.e && _$setStyleProperty(_el$, "width", e);
    t !== _p$?.t && _$setStyleProperty(_el$, "height", t);
    a !== _p$?.a && _$setStyleProperty(_el$, "font-size", a);
    o !== _p$?.o && _$setStyleProperty(_el$, "background", o);
  });
  return _el$;
}
