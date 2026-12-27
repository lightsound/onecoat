// コードの形を読む所。Yukuを呼ぶのは、この1ファイルだけ（21番）。Oxcに替えるときも、ここを直す。
import { parse } from "yuku";

/**
 * 画面のコード（.tsx）を読み、要素の始まりのタグを、出てくる順に返す。読めないコードは null。
 * 位置は、文字数（UTF-16）で数えた、ファイルの先頭からの場所。
 * @param {string} code
 * @param {string} file 拡張子で読み方が決まる
 * @returns {{ tag: string, start: number, nameEnd: number }[] | null}
 */
export function openTags(code, file) {
  const read = parse(code, { path: file });
  if (read.diagnostics.some((d) => d.severity === "error")) return null;
  const out = [];
  const skip = new Set(["loc", "parent", "comments", "tokens"]);
  const walk = (n) => {
    if (Array.isArray(n)) {
      for (const x of n) if (x && typeof x === "object") walk(x);
      return;
    }
    if (n.type === "JSXOpeningElement" && n.name?.type === "JSXIdentifier") {
      out.push({ tag: n.name.name, start: n.start, nameEnd: (n.typeArguments ?? n.name).end });
    }
    for (const k in n) {
      const v = n[k];
      if (v && typeof v === "object" && !skip.has(k)) walk(v);
    }
  };
  walk(read.program);
  return out.sort((a, b) => a.start - b.start);
}

/**
 * 画面のコード（.tsx）を読み、要素（始まりのタグから閉じるタグまで）の場所を、出てくる順に返す。読めないコードは null。
 * 名札と短い命令（13番）が、どこからどこまでが1つの要素かを知るのに使う。
 * @param {string} code
 * @param {string} file 拡張子で読み方が決まる
 * @returns {{ tag: string, start: number, end: number, openEnd: number, closeStart: number | null }[] | null}
 */
export function elements(code, file) {
  const read = parse(code, { path: file });
  if (read.diagnostics.some((d) => d.severity === "error")) return null;
  const out = [];
  const skip = new Set(["loc", "parent", "comments", "tokens"]);
  const nameOf = (n) => (n.type === "JSXMemberExpression" ? `${nameOf(n.object)}.${n.property.name}` : n.type === "JSXNamespacedName" ? `${n.namespace.name}:${n.name.name}` : n.name);
  const walk = (n) => {
    if (Array.isArray(n)) {
      for (const x of n) if (x && typeof x === "object") walk(x);
      return;
    }
    if (n.type === "JSXElement") {
      const open = n.openingElement;
      out.push({ tag: nameOf(open.name), start: n.start, end: n.end, openEnd: open.end, closeStart: n.closingElement ? n.closingElement.start : null });
    }
    for (const k in n) {
      const v = n[k];
      if (v && typeof v === "object" && !skip.has(k)) walk(v);
    }
  };
  walk(read.program);
  return out.sort((a, b) => a.start - b.start);
}
