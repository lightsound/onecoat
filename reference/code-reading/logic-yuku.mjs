// 11番の「処理の差」（better/logic.mjs）を Oxc の木（ESTree）で書き直したもの
import { parse as yp } from "yuku"; import { lineAt } from "./adapters.mjs";
const LOOK = /^(class|className|style|classList|variant|size|tone|weight|ratio|alt|title|label|hint|placeholder|legend|heading|level|icon|aria-(?!modal|hidden|disabled).*|data-kind|width|height|d|viewBox|fill|stroke.*|[cr]?[xy]|r)$/;
const FN = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]), EL = new Set(["JSXElement", "JSXFragment"]);
const isFn = (n) => FN.has(n?.type), sq = (s) => s.replace(/\s+/g, " ").trim();
const kids = (n, f) => { for (const k in n) { const v = n[k]; if (!v || typeof v !== "object") continue; if (Array.isArray(v)) { for (const x of v) if (x && typeof x === "object" && x.type) f(x); } else if (v.type) f(v); } };
const read = (code) => { const r = yp(code, { path: "x.tsx" }); if (r.diagnostics.length) throw Error(r.diagnostics[0].message); return r.program; };
const STMT = /Statement$|^VariableDeclaration$|^Export(Named|Default|All)Declaration$|^ClassDeclaration$/;
export function atoms(code) { const root = read(code), out = [], T = (n) => sq(code.slice(n.start, n.end)), line = lineAt(code);
  const put = (own, kind, text, n, name = "") => out.push({ own, kind, text, name, s: n.start, e: n.end, line: line(n.start) });
  const bone = (n) => { const cut = []; (function f(x) { if (EL.has(x.type)) { cut.push([x.start, x.end]); return; } kids(x, f); })(n); let s = "", at = n.start; for (const [a, b] of cut.sort((p, q) => p[0] - q[0])) { s += code.slice(at, a) + "▢"; at = b; } return sq(s + code.slice(at, n.end)); };
  const lit = (e) => !e || (e.type === "Literal" && (typeof e.value === "string" || typeof e.value === "number")) || (e.type === "TemplateLiteral" && !e.expressions.length);
  (function go(n, own) { const t = n.type;
    if (t === "ImportDeclaration" || t === "TSInterfaceDeclaration" || t === "TSTypeAliasDeclaration") return; if (t === "ExportNamedDeclaration" && n.declaration) return go(n.declaration, own); if (t === "ExportDefaultDeclaration" && isFn(n.declaration)) return go(n.declaration, own);
    if (t === "VariableDeclarator" && isFn(n.init) && /^[A-Z]/.test(T(n.id))) return go(n.init, n.id.name);
    if (t === "FunctionDeclaration" && n.id) own = T(n.id);
    if (t === "JSXOpeningElement") { const tag = T(n.name); for (const a of n.attributes) { if (a.type === "JSXSpreadAttribute") { const c = a.argument; if (c.type === "CallExpression" && T(c.callee) === "style" && c.arguments.every(lit)) continue; put(own, "渡す物", T(a), a, tag); continue; } const k = T(a.name), v = a.value?.type === "JSXExpressionContainer" ? a.value.expression : a.value; if (LOOK.test(k) && (lit(v) || /^(class|className|style)$/.test(k))) continue; if (v && EL.has(v.type)) { put(own, k, "▢", v, tag); go(v, own); } else if (v && !lit(v)) { put(own, k, bone(v), v, tag); go(v, own); } else put(own, k, v ? T(v) : "true", a, tag); } return; }
    if (t === "JSXExpressionContainer") { const x = n.expression; if (x.type !== "JSXEmptyExpression" && !(lit(x) && typeof x.value !== "number")) { put(own, "出す中身", bone(x), x); go(x, own); } return; }
    if (t === "JSXText") return;
    if (STMT.test(t) && t !== "BlockStatement") { const isComp = t === "VariableDeclaration" && n.declarations.some((d) => isFn(d.init) && /^[A-Z]/.test(T(d.id))); if (!isComp) put(own, "文", bone(n), n); }
    if (isFn(n) && n.body && !["BlockStatement", "JSXElement", "ParenthesizedExpression"].includes(n.body.type)) put(own, "すぐ返す", bone(n.body), n.body);
    kids(n, (c) => go(c, own)); })(root, "（外側）"); return out; }
export function pairs(code) { const m = [], line = lineAt(code), G = (n) => code.slice(n.start, n.end); (function go(n) { if (n.type === "JSXElement" && n.closingElement) { const at = n.openingElement.attributes.filter((a) => a.name && /^(on[A-Z]|when$|href$|disabled$)/.test(G(a.name))); if (at.length) { const words = sq(n.children.map((c) => c.type === "JSXText" ? c.value : c.type === "JSXExpressionContainer" && c.expression.type !== "JSXEmptyExpression" && !isFn(c.expression) ? G(c.expression) : c.type === "JSXElement" ? c.children.filter((x) => x.type === "JSXText").map((x) => x.value).join("") : "").join("")).slice(0, 60); if (words) for (const a of at) m.push({ words, name: G(a.name), v: sq(a.value ? G(a.value) : ""), line: line(a.start) }); } } kids(n, go); })(read(code)); return m; }
/** 前後の差。並べ替えは差にしない。range は利用者が指した所（元のコードの行） */
export function diff(before, after, range) {
  const A = atoms(before), B = atoms(after), key = (x) => [x.own, x.kind, x.name, x.text].join("\u0001"), left = new Map(); for (const b of B) { const k = key(b); left.set(k, [...(left.get(k) ?? []), b]); }
  const gone = []; for (const a of A) { const l = left.get(key(a)); if (l?.length) l.shift(); else gone.push(a); } const come = [...left.values()].flat();
  // いちばん内側だけを残す（外側の文は中の差で必ず変わるので）
  const inner = (L) => L.filter((x) => !L.some((y) => y !== x && y.s >= x.s && y.e <= x.e && (y.e - y.s < x.e - x.s))); const g = inner(gone), c = inner(come), rows = [];
  const used = new Set(); for (const a of g) { const b = c.find((y) => !used.has(y) && y.own === a.own && y.kind === a.kind && y.name === a.name); if (b) used.add(b); // 足しただけの文は、前の文がそのまま中に残っている
    const inside = range ? a.line >= range[0] && a.line <= range[1] : false; rows.push({ how: b ? "変えた" : "消した", own: a.own, where: a.name, kind: a.kind, was: a.text, now: b?.text, line: a.line, inside }); }
  for (const b of c) if (!used.has(b)) rows.push({ how: "足した", own: b.own, where: b.name, kind: b.kind, now: b.text, line: b.line });
  const P = pairs(before), Q = pairs(after); for (const q of Q) { const id = (x) => x.words + "\u0001" + x.name, was = P.filter((p) => id(p) === id(q)); if (!was.length || was.some((p) => p.v === q.v) || !P.some((p) => p.name === q.name && p.v === q.v)) continue; if (rows.some((r) => r.now && q.v.includes(r.now))) continue; rows.push({ how: "入れ替えた", own: q.words, where: q.words, kind: q.name, was: was[0].v, now: q.v, line: was[0].line, inside: range ? was[0].line >= range[0] && was[0].line <= range[1] : false }); }
  return rows;
}
