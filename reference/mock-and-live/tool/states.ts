// 型と見本から、画面ごとの状態を自動で作る。AIは使わない。
type Sh = { k: string; n?: string; p?: Record<string, Sh>; of?: any; v?: unknown };
export type State = { name: string; args: Record<string, any>; data?: Record<string, "loading" | "failed"> };
const LONG = "アレクサンドラ勅使河原桜子と本館三階露天風呂つき特別和洋室天空の間", LATIN = "Wolfeschlegelsteinhausenbergerdorff-Oppenheimer.Vandersteen@reservations.example.com";
const optional = (s: Sh) => s.k === "union" && s.of.some((x: Sh) => x.k === "none"); const bare = (s: Sh): Sh => { if (s.k !== "union") return s; const of = s.of.filter((x: Sh) => x.k !== "none"); return of.length === 1 ? of[0] : { ...s, of }; };
export function states(props: Sh, samples: Record<string, any[]>): State[] {
  const keys = Object.keys(props.p!).filter((k) => !/^on[A-Z]/.test(k)), T = (k: string) => bare(props.p![k]!);
  const pick = (s0: Sh): any => { const s = bare(s0); return s.k === "arr" ? samples[s.of.n] ?? [pick(s.of)] : s.k === "obj" ? samples[s.n!]?.[0] ?? Object.fromEntries(Object.entries(s.p!).map(([k, x]) => [k, pick(x)])) : s.k === "union" ? s.of[0].v : s.k === "lit" ? s.v : s.k === "num" ? 3 : s.k === "bool" ? true : ""; };
  const deep = (s0: Sh, v: any, f: (s: Sh, v: any, key: string, parent: Sh) => any, key = "", parent = s0): any => { const s = bare(s0); const w = f(s0, v, key, parent); if (w !== v || v == null) return w; return s.k === "arr" ? v.map((x: any) => deep(s.of, x, f, key, parent)) : s.k === "obj" ? Object.fromEntries(Object.entries(s.p!).map(([k, x]) => [k, deep(x, v[k], f, k, s)]).filter(([, x]) => x !== undefined)) : v; };
  const base = Object.fromEntries(keys.map((k) => [k, pick(props.p![k]!)])), all = (f: any) => Object.fromEntries(keys.map((k) => [k, deep(props.p![k]!, base[k], f, k, props)]));
  const out: State[] = [{ name: "通常", args: base }]; const add = (name: string, args: any, data?: any) => { if (data || JSON.stringify(args) !== JSON.stringify(base)) out.push({ name, args, data }); };
  const text = (t: string) => (s: Sh, v: any, k: string) => bare(s).k === "str" && v && !/^\d{4}-\d\d-\d\d|^(https?|data):|^\//.test(v) && !/^id$/i.test(k) ? t : v;
  for (const k of keys) if (T(k).k === "arr") { add(`${k} が空`, { ...base, [k]: [] }); add(`${k} が200件`, { ...base, [k]: Array.from({ length: 200 }, (_, i) => { const x = base[k][i % base[k].length]; return x?.id ? { ...x, id: `${x.id}-${i}` } : x; }) }); }
  add("文字が長い", all(text(LONG))); add("区切れない英字", all(text(LATIN)));
  add("省ける値が全部なし", all((s: Sh, v: any) => (optional(s) ? undefined : v)));
  add("省ける値が全部あり", all((s: Sh, v: any, key: string, parent: Sh) => (optional(s) && v === undefined ? (samples[parent.n!] ?? []).map((x) => x[key]).find((x) => x !== undefined) ?? pick(s) : v)));
  const count = (n: number) => all((s: Sh, v: any) => (bare(s).k === "num" ? n : v)); add("数が大きい", count(98_765_432)); add("数が0", count(0));
  for (const k of keys) if (T(k).k === "obj") for (const [f, x] of Object.entries(T(k).p!)) { const u = bare(x); if (u.k === "union") for (const o of u.of) add(`${f} = ${o.v}`, { ...base, [k]: { ...base[k], [f]: o.v } }); }
  for (const k of keys) if (["arr", "obj"].includes(T(k).k)) { add(`${k} を読込中`, base, { [k]: "loading" }); add(`${k} の読込に失敗`, base, { [k]: "failed" }); }
  return out;
}
