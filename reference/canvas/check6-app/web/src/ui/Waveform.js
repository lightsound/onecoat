import { template as _$template } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
import { setAttribute as _$setAttribute } from "@solidjs/web";
import { heldRead as _$heldRead } from "@solidjs/web";
import { delegateEvents as _$delegateEvents } from "@solidjs/web";
var _tmpl$ = _$template(`<div data-f=ui/Waveform class=wave><svg viewBox="0 0 960 100"preserveAspectRatio=none width=100% height=100% aria-hidden=true><path stroke=var(--line) stroke-width=5></path><path stroke=var(--accent) stroke-width=5></path></svg><input type=range aria-label=再生位置 min=0>`);
import { createMemo } from "solid-js";
import { px, random, time } from "./types";
import"./Waveform.css";
export function Waveform(p) {
  const count = 96;
  const peaks = createMemo(() => {
    const r = random(p.seed * 31);
    return Array.from({ length: count }, (_, i) => 10 + 86 * (0.35 + 0.65 * Math.abs(Math.sin(i / 7.5) * Math.cos(i / 23))) * (0.45 + 0.55 * r()));
  });
  const bars = (played) => peaks().map((k, i) => (i + 0.5) / count <= p.position / p.seconds === played ? `M${i * 10 + 5} ${50 - k / 2}v${k}` : "").join("");
  var _el$ = _tmpl$();
  var _el$2 = _el$.firstChild;
  var _el$3 = _el$2.firstChild;
  var _el$4 = _el$3.nextSibling;
  var _el$5 = _el$2.nextSibling;
  _el$5._$$input = (e) => p.onSeek?.(e.currentTarget.valueAsNumber);
  _$effect(() => {
    return {
      e: px(p.h ?? 96),
      t: bars(false),
      a: bars(true),
      o: `${time(p.position)} / ${time(p.seconds)}`,
      i: p.seconds,
      n: p.position,
      s: _$heldRead()
    };
  }, ({ e, t, a, o, i, n, s }, _p$) => {
    e !== _p$?.e && _$setStyleProperty(_el$, "height", e);
    t !== _p$?.t && _$setAttribute(_el$3, "d", t);
    a !== _p$?.a && _$setAttribute(_el$4, "d", a);
    o !== _p$?.o && _$setAttribute(_el$5, "aria-valuetext", o);
    i !== _p$?.i && _$setAttribute(_el$5, "max", i);
    (n !== _p$?.n || !s) && (_el$5.value = n ?? "");
  });
  return _el$;
}
_$delegateEvents(["input"]);
