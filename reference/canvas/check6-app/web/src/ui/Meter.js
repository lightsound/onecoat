import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=ui/Meter style=display:flex;align-items:flex-end;gap:4px;height:40px>`);
var _tmpl$2 = _$template(`<span data-f=ui/Meter style=width:8px;background:var(--art4);border-radius:2px>`);
import { createSignal, For, onCleanup } from "solid-js";
export function Meter(p) {
  const [list, set] = createSignal(Array.from({ length: p.count }, (_, i) => 0.3 + i * 7 % 10 / 15));
  let id = 0;
  const loop = () => {
    set(Array.from({ length: p.count }, () => 0.2 + 0.8 * Math.random()));
    id = requestAnimationFrame(loop);
  };
  id = requestAnimationFrame(loop);
  onCleanup(() => cancelAnimationFrame(id));
  var _el$ = _tmpl$();
  _$insert(_el$, _$createComponent(For, {
    get each() {
      return list();
    },
    keyed: false,
    children: (v) => (() => {
      var _el$2 = _tmpl$2();
      _$effect(() => `${Math.round(v() * 40)}px`, (_v$) => {
        _$setStyleProperty(_el$2, "height", _v$);
      });
      return _el$2;
    })()
  }));
  return _el$;
}
