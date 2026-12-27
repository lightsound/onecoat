export function cuts(s) { // JSXを含む部分文字列を、最後に完結した位置まで戻して閉じる
  const st = []; let i = 0; const marks = []; const mark = () => { marks.push([i, st.slice()]); };
  const top = () => st[st.length - 1];
  while (i < s.length) { const c = s[i], t = top();
    if (t && t[0] === "<" && t !== "<tag") { // 子要素の中
      if (c === "{") { st.push("{"); i++; continue; }
      if (s.startsWith("</", i)) { const e = s.indexOf(">", i); if (e < 0) break; st.pop(); i = e + 1; mark(); continue; }
      if (c === "<") { const m = /^<([A-Za-z.]*)/.exec(s.slice(i)); st.push("<tag"); st.name = undefined; i += m[0].length; st.push("n:" + m[1]); continue; }
      i++; continue; }
    if (t?.startsWith("n:")) { // 開始タグの中
      if (c === '"' || c === "'") { const e = s.indexOf(c, i + 1); if (e < 0) break; i = e + 1; continue; }
      if (c === "{") { st.push("{"); i++; continue; }
      if (s.startsWith("/>", i)) { st.pop(); st.pop(); i += 2; mark(); continue; }
      if (c === ">") { const n = st.pop().slice(2); st.pop(); st.push("<" + n); i++; mark(); continue; }
      i++; continue; }
    if (c === '"' || c === "'") { const e = s.indexOf(c, i + 1); if (e < 0) break; i = e + 1; continue; }
    if (c === "`") { let k = i + 1, d = 0; for (; k < s.length; k++) { if (s.startsWith("${", k)) { d++; k++; } else if (s[k] === "}" && d) d--; else if (s[k] === "`" && !d) break; } if (k >= s.length) break; i = k + 1; continue; }
    if ("{([".includes(c)) { st.push(c); i++; continue; }
    if ("})]".includes(c)) { st.pop(); i++; if (top()?.[0] === "<" || !st.length) mark(); continue; }
    if (c === "<" && /^<[A-Za-z][\w.]*[\s/>]/.test(s.slice(i)) && /[(>{?:&=\n]\s*$/.test(s.slice(0, i)) && st.length) { const m = /^<([A-Za-z.]*)/.exec(s.slice(i)); st.push("<tag", "n:" + m[1]); i += m[0].length; continue; }
    i++; }
  return marks.reverse().map(([safe, safeSt]) => () => s.slice(0, safe) + safeSt.reverse().map((x) => x === "{" ? "}" : x === "(" ? ")" : x === "[" ? "]" : x.startsWith("n:") ? "/>" : x === "<tag" ? "" : `</${x.slice(1)}>`).join("")); }
import { parse } from "yuku";
export function close(s) { let n = 0; for (const f of cuts(s)) { if (n++ > 60) break; for (const add of ["", null]) { let k = f(); if (add === null) k = k.replace(/(\))?\}((?:<\/[\w.]+>|[)}\]])*)$/, "$1 : null}$2"); if (!parse(k, { path: "a.tsx" }).diagnostics.length) return k; } } return null; }
