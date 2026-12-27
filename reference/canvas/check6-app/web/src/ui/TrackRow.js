import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { delegateEvents as _$delegateEvents } from "@solidjs/web";
var _tmpl$ = _$template(`<button data-f=ui/TrackRow type=button class=track-row><span class=grow><!><!></span><!>`);
import { Cover } from "./Cover";
import { Text } from "./Text";
import { time } from "./types";
import"./TrackRow.css";
export function TrackRow(p) {
  var _el$ = _tmpl$();
  var _el$2 = _el$.firstChild;
  var _el$3 = _el$2.firstChild;
  var _el$4 = _el$3.nextSibling;
  var _el$5 = _el$2.nextSibling;
  _el$._$$click = () => p.onClick?.();
  _$insert(_el$, _$createComponent(Cover, {
    get seed() {
      return p.track.seed;
    },
    w: 48,
    h: 48,
    radius: 8
  }), _el$2);
  _$insert(_el$2, _$createComponent(Text, {
    weight: 600,
    truncate: true,
    get children() {
      return p.track.title;
    }
  }), _el$3);
  _$insert(_el$2, _$createComponent(Text, {
    size: "sm",
    color: "muted",
    truncate: true,
    get children() {
      return p.track.artist;
    }
  }), _el$4);
  _$insert(_el$, _$createComponent(Text, {
    size: "sm",
    color: "muted",
    mono: true,
    get children() {
      return time(p.track.seconds);
    }
  }), _el$5);
  return _el$;
}
_$delegateEvents(["click"]);
