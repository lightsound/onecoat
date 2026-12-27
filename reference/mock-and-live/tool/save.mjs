// 本番から受け取った（伏せたあとの）一覧から、形の端になる行だけを選び、型つきの見本として書き出す
export function representatives(rows) {
  const want = new Map(), tell = (key, score, r) => { const x = want.get(key); if (!x || score > x[0]) want.set(key, [score, r]); };
  const see = (v, path, r) => { if (v && typeof v === "object") { for (const k in v) see(v[k], `${path}.${k}`, r); return; } if (typeof v === "number") { tell(path + " 大", v, r); tell(path + " 小", -v, r); } if (typeof v === "string") { const n = [...v].length; tell(path + " 長", n, r); tell(path + " 短", -n, r); tell(path + " 切れ目なし", Math.max(...v.split(/[\s\u3000-\u9fff]/).map((x) => x.length)), r); if (/\n/.test(v)) tell(path + " 改行", n, r); if (/^[a-z]+$/.test(v) && v.length < 12) tell(`${path}=${v}`, 0, r); } if (typeof v === "boolean") tell(`${path}=${v}`, 0, r); };
  const keys = new Set(); const walk = (o, p) => { for (const k in o) { keys.add(`${p}.${k}`); if (o[k] && typeof o[k] === "object") walk(o[k], `${p}.${k}`); } }; rows.forEach((r) => walk(r, "")); const get = (r, p) => p.slice(1).split(".").reduce((o, k) => o?.[k], r);
  for (const r of rows) { see(r, "", r); for (const k of keys) if (get(r, k) === undefined) tell(k + " なし", 0, r); }
  const out = [], left = new Map([...want].map(([k, [s]]) => [k, s])); // できるだけ少ない行で全部の端を含める
  const covers = (r) => { const m = new Map(), t = (k, s) => m.set(k, Math.max(s, m.get(k) ?? -Infinity)); const old = tellTo(t); old(r); return [...left].filter(([k, s]) => m.get(k) === s).map(([k]) => k); };
  const tellTo = (t) => (r) => { const s2 = (v, p) => { if (v && typeof v === "object") { for (const k in v) s2(v[k], `${p}.${k}`); return; } if (typeof v === "number") { t(p + " 大", v); t(p + " 小", -v); } if (typeof v === "string") { const n = [...v].length; t(p + " 長", n); t(p + " 短", -n); t(p + " 切れ目なし", Math.max(...v.split(/[\s\u3000-\u9fff]/).map((x) => x.length))); if (/\n/.test(v)) t(p + " 改行", n); t(`${p}=${v}`, 0); } if (typeof v === "boolean") t(`${p}=${v}`, 0); }; s2(r, ""); for (const k of keys) if (get(r, k) === undefined) t(k + " なし", 0); };
  while (left.size) { let best, bc = []; for (const r of rows) { const c = covers(r); if (c.length > bc.length) [best, bc] = [r, c]; } if (!best) break; out.push(best); bc.forEach((k) => left.delete(k)); }
  return out;
}
export const file = (type, rows) => `import type { ${type} } from "./types";\n// 本番から保存。個人情報は別の値に替えてある。\nexport const saved = ${JSON.stringify(rows, null, 1).replace(/"(\w+)":/g, "$1:").replace(/\n\s*/g, " ")} satisfies ${type}[];\n`.replace(/ \{ id/g, "\n  { id");
