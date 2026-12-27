// 13番の名札付け（el.mjs の label）を Oxc で書き直したもの。答えは TypeScript 5.9 版と同じになるはず
import { parse as yp } from "yuku"; import { lineAt, estree } from "./adapters.mjs";
export function label(code) { const f = yp(code, { path: "x.tsx" }), r = { program: f.program, errors: f.diagnostics }, ln = lineAt(code), L = code.split("\n"), els = new Map(), inEl = new Set(); const starts = [0]; for (const l of L) starts.push(starts.at(-1) + l.length + 1);
  if (r.errors.length && !r.program.body.length) throw Error("読めない: " + r.errors[0].message);
  // 木を上から順に。TypeScript版と同じ順（親が先）
  for (const x of estree(r.program, code)) { const a = ln(x.s), b = ln(x.e); if (L[a - 1].slice(0, x.s - starts[a - 1]).trim() || L[b - 1].slice(x.e - starts[b - 1]).trim()) continue; els.set(x.tag + a, { a, b, oa: a, ob: ln(x.oe), close: x.cs == null ? null : ln(x.cs) }); for (let i = a; i <= b; i++) inEl.add(i); }
  const by = new Map([...els].map(([k, e]) => [e.a, k])); return { els, view: L.map((l, i) => `${by.get(i + 1) ?? (inEl.has(i + 1) ? "" : i + 1)}|${l}`).join("\n") }; }
