import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=ui/Notice style=display:flex;gap:16px;align-items:center;padding:20px;border-radius:var(--radius);background:var(--surface)><span style="flex:1 1 0;min-width:0;display:flex;flex-direction:column"><!><!></span><!>`);
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Text } from "./Text";
export function Notice(p) {
  var _el$ = _tmpl$();
  var _el$2 = _el$.firstChild;
  var _el$3 = _el$2.firstChild;
  var _el$4 = _el$3.nextSibling;
  var _el$5 = _el$2.nextSibling;
  _$insert(_el$, _$createComponent(Icon, {
    get name() {
      return p.icon;
    },
    size: 24,
    color: "accent"
  }), _el$2);
  _$insert(_el$2, _$createComponent(Text, {
    weight: 600,
    get children() {
      return p.title;
    }
  }), _el$3);
  _$insert(_el$2, _$createComponent(Text, {
    size: "sm",
    color: "muted",
    get children() {
      return p.body;
    }
  }), _el$4);
  _$insert(_el$, (() => {
    var _c$ = _$memo(() => {
      return !!p.action;
    });
    return () => {
      return _c$() ? _$createComponent(Button, {
        variant: "soft",
        onClick: () => p.onAction?.(),
        get children() {
          return p.action;
        }
      }) : null;
    };
  })(), _el$5);
  return _el$;
}
