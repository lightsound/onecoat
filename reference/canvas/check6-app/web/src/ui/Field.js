import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { memo as _$memo } from "@solidjs/web";
import { readShallow as _$readShallow } from "@solidjs/web";
import { className as _$className } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
import { setAttribute as _$setAttribute } from "@solidjs/web";
import { heldRead as _$heldRead } from "@solidjs/web";
var _tmpl$ = _$template(`<label data-f=ui/Field class=field><b></b><input><small>`);
import"./Field.css";
export function Field(p) {
  var _el$ = _tmpl$();
  var _el$2 = _el$.firstChild;
  var _el$3 = _el$2.nextSibling;
  var _el$4 = _el$3.nextSibling;
  _$insert(_el$2, () => {
    return p.label;
  });
  _$insert(_el$4, () => {
    return p.error ?? p.hint ?? "";
  });
  _$effect(() => {
    return {
      e: p.value,
      t: p.error ? "true" : undefined,
      a: _$readShallow(p.error ? "bad" : undefined),
      o: _$heldRead()
    };
  }, ({ e, t, a, o }, _p$) => {
    (e !== _p$?.e || !o) && (_el$3.value = e ?? "");
    t !== _p$?.t && _$setAttribute(_el$3, "aria-invalid", t);
    _$className(_el$4, a, _p$?.a);
  });
  return _el$;
}
