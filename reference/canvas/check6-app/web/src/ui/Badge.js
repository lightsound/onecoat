import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { className as _$className } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<span data-f=ui/Badge>`);
import"./Badge.css";
export function Badge(p) {
  var _el$ = _tmpl$();
  _$insert(_el$, () => {
    return p.children;
  });
  _$effect(() => `badge ${p.tone}`, (_v$, _$p) => {
    _$className(_el$, _v$, _$p);
  });
  return _el$;
}
