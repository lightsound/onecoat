import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { className as _$className } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
import { setAttribute as _$setAttribute } from "@solidjs/web";
import { delegateEvents as _$delegateEvents } from "@solidjs/web";
var _tmpl$ = _$template(`<button data-f=ui/IconButton type=button>`);
import { Icon } from "./Icon";
import { px } from "./types";
import"./IconButton.css";
const buttonSize = {
  sm: 36,
  md: 48,
  lg: 72
};
export function IconButton(p) {
  var _el$ = _tmpl$();
  _el$._$$click = () => p.onClick?.();
  _$insert(_el$, _$createComponent(Icon, {
    get name() {
      return p.icon;
    },
    get size() {
      return Math.round(buttonSize[p.size ?? "md"] * 0.46);
    }
  }));
  _$effect(() => {
    return {
      e: `icon-button ${p.variant ?? "ghost"}`,
      t: p.label,
      a: px(buttonSize[p.size ?? "md"]),
      o: px(buttonSize[p.size ?? "md"])
    };
  }, ({ e, t, a, o }, _p$) => {
    _$className(_el$, e, _p$?.e);
    t !== _p$?.t && _$setAttribute(_el$, "aria-label", t);
    a !== _p$?.a && _$setStyleProperty(_el$, "width", a);
    o !== _p$?.o && _$setStyleProperty(_el$, "height", o);
  });
  return _el$;
}
_$delegateEvents(["click"]);
