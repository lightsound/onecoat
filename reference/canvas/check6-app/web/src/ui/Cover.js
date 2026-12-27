import { template as _$template } from "@solidjs/web";
import { insert as _$insert } from "@solidjs/web";
import { setStyleProperty as _$setStyleProperty } from "@solidjs/web";
import { effect as _$effect } from "@solidjs/web";
import { setAttribute as _$setAttribute } from "@solidjs/web";
var _tmpl$ = _$template(`<svg data-f=ui/Cover viewBox="0 0 400 400"preserveAspectRatio="xMidYMid slice"style=flex:none;display:block><circle r=170 fill=none stroke-opacity=.25 stroke-width=1.5></circle><circle r=138 fill=none stroke-opacity=.45 stroke-width=1.5></circle><circle r=104></circle><path></path><rect x=0 y=352 width=400 height=48></rect><rect x=0 y=336 width=400 height=8 fill-opacity=.5>`);
var _tmpl$2 = _$template(`<svg data-f=ui/Cover><rect width=210></svg>`, 2);
import { createMemo } from "solid-js";
import { px, random } from "./types";
const palettes = [
  [
    "art1",
    "art2",
    "art3",
    "accent"
  ],
  [
    "art4",
    "art1",
    "art2",
    "art3"
  ],
  [
    "art2",
    "accent",
    "art1",
    "art3"
  ],
  [
    "art3",
    "art1",
    "accent",
    "art4"
  ]
];
export function Cover(p) {
  const art = createMemo(() => {
    const r = random(p.seed * 7919), palette = palettes[p.seed % palettes.length];
    const cx = 175 + r() * 50, cy = 150 + r() * 50;
    const gap = 22 + r() * 8;
    const bands = Array.from({ length: 4 }, (_, i) => ({
      y: cy + 18 + i * gap,
      height: 5 + i * 3
    }));
    return {
      palette,
      cx,
      cy,
      bands
    };
  });
  const fill = (i) => `var(--${art().palette[i]})`;
  var _el$ = _tmpl$();
  var _el$2 = _el$.firstChild;
  var _el$3 = _el$2.nextSibling;
  var _el$4 = _el$3.nextSibling;
  var _el$5 = _el$4.nextSibling;
  var _el$6 = _el$5.nextSibling;
  var _el$7 = _el$6.nextSibling;
  _$insert(_el$, () => {
    return art().bands.map((b) => (() => {
      var _el$8 = _tmpl$2();
      _$effect(() => {
        return {
          e: art().cx - 105,
          t: b.y,
          a: b.height,
          o: fill(0)
        };
      }, ({ e, t, a, o }, _p$) => {
        e !== _p$?.e && _$setAttribute(_el$8, "x", e);
        t !== _p$?.t && _$setAttribute(_el$8, "y", t);
        a !== _p$?.a && _$setAttribute(_el$8, "height", a);
        o !== _p$?.o && _$setAttribute(_el$8, "fill", o);
      });
      return _el$8;
    })());
  }, _el$6);
  _$effect(() => {
    return {
      e: p.w,
      t: p.h,
      a: p.label ? "img" : undefined,
      o: p.label,
      i: p.label ? undefined : "true",
      n: px(p.radius),
      s: fill(0),
      h: art().cx,
      r: art().cy,
      d: fill(2),
      l: art().cx,
      u: art().cy,
      c: fill(2),
      w: art().cx,
      m: art().cy,
      f: fill(1),
      y: `M${art().cx - 104} ${art().cy}a104 104 0 0 0 208 0z`,
      g: fill(3),
      p: fill(2),
      b: fill(2)
    };
  }, ({ e, t, a, o, i, n, s, h, r, d, l, u, c, w, m, f, y, g, p, b }, _p$) => {
    e !== _p$?.e && _$setAttribute(_el$, "width", e);
    t !== _p$?.t && _$setAttribute(_el$, "height", t);
    a !== _p$?.a && _$setAttribute(_el$, "role", a);
    o !== _p$?.o && _$setAttribute(_el$, "aria-label", o);
    i !== _p$?.i && _$setAttribute(_el$, "aria-hidden", i);
    n !== _p$?.n && _$setStyleProperty(_el$, "border-radius", n);
    s !== _p$?.s && _$setStyleProperty(_el$, "background", s);
    h !== _p$?.h && _$setAttribute(_el$2, "cx", h);
    r !== _p$?.r && _$setAttribute(_el$2, "cy", r);
    d !== _p$?.d && _$setAttribute(_el$2, "stroke", d);
    l !== _p$?.l && _$setAttribute(_el$3, "cx", l);
    u !== _p$?.u && _$setAttribute(_el$3, "cy", u);
    c !== _p$?.c && _$setAttribute(_el$3, "stroke", c);
    w !== _p$?.w && _$setAttribute(_el$4, "cx", w);
    m !== _p$?.m && _$setAttribute(_el$4, "cy", m);
    f !== _p$?.f && _$setAttribute(_el$4, "fill", f);
    y !== _p$?.y && _$setAttribute(_el$5, "d", y);
    g !== _p$?.g && _$setAttribute(_el$5, "fill", g);
    p !== _p$?.p && _$setAttribute(_el$6, "fill", p);
    b !== _p$?.b && _$setAttribute(_el$7, "fill", b);
  });
  return _el$;
}
