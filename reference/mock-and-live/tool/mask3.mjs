// 型にそって値を調べ、「見せてよい」と書いていない値を、長さと文字の種類が同じ別の値に替える。
import crypto from "node:crypto";
const G = [["ijlt|.,'", ""], ["abcdefghijklmnopqrstuvwxyz", "abcdefghijklmnopqrstuvwxyz"], ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"], ["0123456789", "0123456789"], ["ぁぃぅぇぉっゃゅょァィゥェォッャュョ", "ぁぃぅぇぉっゃゅょ"], ["àáâãäåèéêëìíîïòóôõöøùúûüçñýÿ", "àáâäèéêëòóôöùúûü"], ["ÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖØÙÚÛÜÇÑÝ", "ÀÁÂÄÈÉÊËÒÓÔÖÙÚÛÜ"]].slice(1).map(([a, b]) => [new Set(a), b]);
const KANJI = "山川田中村木林森石井上下本松竹梅原野高橋安東西南北金春夏秋冬青白黒赤大小島岡池沢谷", HIRA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめも", KATA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモ";
export function masker({ show = [], secret = crypto.randomBytes(32), composed } = {}) {
  const open = new Set(show), back = new Map(), seen = new Map(), hidden = new Set(), problems = new Map(); let row = "";
  const bytes = (v) => { let b = crypto.createHmac("sha256", secret).update(v).digest(), i = 0; return (n) => { if (i + 2 > b.length) { b = crypto.createHmac("sha256", secret).update(b).digest(); i = 0; } const x = b.readUInt16BE(i); i += 2; return x % n; }; };
  const text = (v) => {
    if (seen.has(v)) return seen.get(v); let out; const r = bytes(v);
    const d = v.match(/^(\d{4})-(\d\d)-(\d\d)(.*)$/s);
    if (d && !Number.isNaN(Date.parse(v))) out = new Date(Date.UTC(+d[1], +d[2] - 1, +d[3]) + (Math.abs(Date.parse(v) - Date.now()) > 3 * 365 * 864e5 ? 400 + r(4000) : 1 + r(150)) * (r(2) ? 1 : -1) * 864e5).toISOString().slice(0, 10) + d[4];
    else if (/^(https?:|data:image)/.test(v) && !/\s/.test(v) && /\.(jpe?g|png|webp|gif|avif)(\?|$)|^data:image/i.test(v)) out = `/__photo/${r(360)}.svg`;
    else for (let n = 0; n < 5 && (out === undefined || (out === v && /[\p{L}\p{N}]/u.test(v)) || (back.has(out) && back.get(out) !== v)); n++) out = [...v].map((c) => { const g = G.find(([a]) => a.has(c)); const from = g ? g[1] : c === "ー" ? null : /\p{Script=Han}/u.test(c) ? KANJI : /\p{Script=Hiragana}/u.test(c) ? HIRA : /\p{Script=Katakana}/u.test(c) ? KATA : /\p{Script=Hangul}/u.test(c) ? "가나다라마바사" : /\p{Extended_Pictographic}/u.test(c) ? "" : /[\p{L}\p{N}]/u.test(c) ? "x" : null; return from === null ? c : from === "" ? "🙂" : from[r(from.length)]; }).join("");
    seen.set(v, out); if (v) back.set(out, v); return out;
  };
  const num = (v) => { const r = bytes("n" + v); const s = String(v); let first = true; return Number([...s].map((c) => { if (!/\d/.test(c)) return c; const x = first ? (c === "0" ? 0 : 1 + r(9)) : r(10); first = false; return x; }).join("")); };
  const say = (path, what) => problems.set(`${path}: ${what}`, (problems.get(`${path}: ${what}`) ?? 0) + 1);
  const kind = (v) => (v === undefined ? "none" : v === null ? "null" : Array.isArray(v) ? "arr" : { string: "str", number: "num", boolean: "bool", object: "obj" }[typeof v]);
  const fits = (s, v) => s.k === "any" || (s.k === "union" ? s.of.some((x) => fits(x, v)) : s.k === "lit" ? s.v === v : s.k === kind(v) && (s.k !== "obj" || Object.entries(s.p).every(([k, x]) => x.k !== "lit" || x.v === v[k])));
  const hide = (path, v) => { const k = kind(v); if (open.has(path)) { if (k === "str" && composed?.(v)) { say(path, "見せてよい項目に本番のほかの値が混ざっている（伏せた）"); hidden.add(path); return text(v); } return v; } if (k === "str") { hidden.add(path); return text(v); } if (k === "num") { hidden.add(path); return v > 1e12 && v < 2.2e12 ? v + (1 + bytes("t" + v)(150)) * (bytes("u" + v)(2) ? 1 : -1) * 864e5 : num(v); } if (k === "bool") { hidden.add(path); return bytes("b" + path + row)(2) === 1; } return v; };
  const walk = (s, v, path) => {
    if (!fits(s, v)) { say(path, `${want(s)} のはずが ${v === null ? "null" : v === undefined ? "なし" : { str: "文字", num: "数", bool: "はい/いいえ", arr: "一覧", obj: "まとまり" }[kind(v)]}`); if (typeof v === "object" && v) return undefined; return v == null ? v : hide(path + "!", v); }
    if (s.k === "union") { const m = s.of.find((x) => fits(x, v)); return m.k === "lit" ? v : walk(m, v, path); }
    if (s.k === "lit" || v == null) return v;
    if (s.k === "arr") return v.map((x) => walk(s.of, x, path));
    if (s.k === "obj") { const name = s.n && s.n !== "__type" ? s.n : path; const o = {}, outer = row; row = JSON.stringify(v); for (const k in s.p) { const x = walk(s.p[k], v[k], `${name}.${k}`); if (x !== undefined) o[k] = x; } for (const k in v) if (!(k in s.p)) say(`${name}.${k}`, "型にない項目（渡していない）"); row = outer; return o; }
    if (s.k === "any") { say(path, "型が any なので渡していない"); return undefined; }
    return hide(path, v);
  };
  const want = (s) => s.k === "union" ? s.of.map(want).join(" か ") : s.k === "lit" ? JSON.stringify(s.v) : { str: "文字", num: "数", bool: "はい/いいえ", arr: "一覧", obj: "まとまり", none: "なし", null: "null" }[s.k] ?? s.k;
  const unmask = (v) => typeof v === "string" ? back.get(v) ?? v : Array.isArray(v) ? v.map(unmask) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unmask(x)])) : v;
  return { walk, unmask, text, hidden, problems, known: (v) => back.has(v) };
}
