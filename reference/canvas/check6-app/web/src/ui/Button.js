import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { className as _$className } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
import { delegateEvents as _$delegateEvents } from "@solidjs/web";
var _tmpl$ = _$template(`<button data-f=ui/Button type=button>`);
import"./Button.css";
export function Button(p) {
  var _el$ = _tmpl$();
  _el$._$$click = () => p.onClick?.();
  _$insert(_el$, () => {
    return p.children;
  });
  _$effect(() => `button ${p.variant ?? "solid"}`, (_v$, _$p) => {
    _$className(_el$, _v$, _$p);
  });
  return _el$;
}
_$delegateEvents(["click"]);
