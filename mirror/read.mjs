// コードの形を読む所。Yukuを呼ぶのは、この1ファイルだけ（21番）。Oxcに替えるときも、ここを直す。
import { parse } from "yuku";

const SKIP = new Set(["loc", "parent", "comments", "tokens"]);
/**
 * コードを読み、木の全部の節を see に見せ、see が返した物を、出てくる順に並べて返す。読めないコードは null。
 * @template T
 * @param {string} code
 * @param {string} file 拡張子で読み方が決まる
 * @param {(node: any) => (T & { start: number }) | null} see 要る節なら、返す物。要らなければ null
 * @returns {T[] | null}
 */
function collect(code, file, see) {
  const read = parse(code, { path: file });
  if (read.diagnostics.some((d) => d.severity === "error")) return null;
  const out = [];
  const walk = (n) => {
    // 並び（配列）も、同じように中へ入る。並びそのものは、要る節ではない
    const found = Array.isArray(n) ? null : see(n);
    if (found) out.push(found);
    for (const k in n) {
      const v = n[k];
      if (v && typeof v === "object" && !SKIP.has(k)) walk(v);
    }
  };
  walk(read.program);
  return out.sort((a, b) => a.start - b.start);
}

/**
 * 画面のコード（.tsx）を読み、要素の始まりのタグを、出てくる順に返す。読めないコードは null。
 * 位置は、文字数（UTF-16）で数えた、ファイルの先頭からの場所。
 * @param {string} code
 * @param {string} file 拡張子で読み方が決まる
 * @returns {{ tag: string, start: number, nameEnd: number }[] | null}
 */
export function openTags(code, file) {
  return collect(code, file, (n) =>
    n.type === "JSXOpeningElement" && n.name?.type === "JSXIdentifier" ? { tag: n.name.name, start: n.start, nameEnd: (n.typeArguments ?? n.name).end } : null,
  );
}

/** タグの名前。`a.b` や `a:b` の形も、書いたとおりの文字にする */
const nameOf = (n) => (n.type === "JSXMemberExpression" ? `${nameOf(n.object)}.${n.property.name}` : n.type === "JSXNamespacedName" ? `${n.namespace.name}:${n.name.name}` : n.name);
/**
 * 画面のコード（.tsx）を読み、要素（始まりのタグから閉じるタグまで）の場所を、出てくる順に返す。読めないコードは null。
 * 名札と短い命令（13番）が、どこからどこまでが1つの要素かを知るのに使う。
 * @param {string} code
 * @param {string} file 拡張子で読み方が決まる
 * @returns {{ tag: string, start: number, end: number, openEnd: number, closeStart: number | null }[] | null}
 */
export function elements(code, file) {
  return collect(code, file, (n) => {
    if (n.type !== "JSXElement") return null;
    const open = n.openingElement;
    return { tag: nameOf(open.name), start: n.start, end: n.end, openEnd: open.end, closeStart: n.closingElement ? n.closingElement.start : null };
  });
}
