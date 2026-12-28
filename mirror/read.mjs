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


// ここから下は、直す前と後のコードを比べて、「見た目だけの直し」か「処理も変わった」かを分ける所（11番の「処理の差」）。
// 手本は reference/code-reading/logic-yuku.mjs。Fallowの箱の決まりで、このファイルはほかを読めないので、同じファイルに置く。
// 考え方: コードを「処理のかけら」（文、押したときの動き、出す中身など）に分け、前後で同じかけらを消していく。残った物が差。
// 見た目だけの物（class、style、文字、色や大きさの名前）は、かけらにしない。並べ替えただけの物は、差にしない。

/** 見た目だけを決める名前。値が決まった文字や数なら、処理ではない */
const LOOK =
  /^(class|className|style|classList|variant|size|tone|weight|ratio|alt|title|label|hint|placeholder|legend|heading|level|icon|aria-(?!modal|hidden|disabled).*|data-kind|width|height|d|viewBox|fill|stroke.*|[cr]?[xy]|r)$/;
/** 中に条件が書いてあっても、見た目の出し分けと見る名前 */
const STYLE = /^(class|className|style)$/;
/** 押したときの動きや、出す出さないを決める名前。ボタンどうしで入れ替わっていないかを見る */
const ACTS = /^(on[A-Z]|when$|href$|disabled$)/;
const STATEMENT = /Statement$|^VariableDeclaration$|^Export(Named|Default|All)Declaration$|^ClassDeclaration$/;
const FUNCTIONS = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]);
const ELEMENTS = new Set(["JSXElement", "JSXFragment"]);
const BLOCKS = new Set(["BlockStatement", "JSXElement", "ParenthesizedExpression"]);
const OUTSIDE = "（外側）";

const squeeze = (s) => s.replace(/\s+/g, " ").trim();
const isFunction = (n) => FUNCTIONS.has(n?.type);
const isNode = (v) => Boolean(v) && typeof v === "object" && typeof v.type === "string";
/** 決まった文字か数（式ではない物）。無いときも、決まった物として扱う */
const isFixed = (e) => !e || (e.type === "Literal" && ["string", "number"].includes(typeof e.value)) || (e.type === "TemplateLiteral" && e.expressions.length === 0);
/** 大文字で始まる名前に入れた関数は、部品 */
const isPart = (d) => isFunction(d.init) && /^[A-Z]/.test(d.id?.name ?? "");

/** 節のすぐ下の節を、順に見せる */
function each(n, see) {
  for (const k in n) {
    if (SKIP.has(k)) continue;
    for (const v of [n[k]].flat()) if (isNode(v)) see(v);
  }
}

/** 節の中の要素（タグ）を ▢ に替えた文字。中の見た目を直しただけでは、変わらないようにする */
function bone(code, n) {
  const cuts = [];
  const find = (x) => (ELEMENTS.has(x.type) ? cuts.push(x) : each(x, find));
  find(n);
  let said = "";
  let at = n.start;
  for (const cut of cuts.sort((a, b) => a.start - b.start)) {
    said += `${code.slice(at, cut.start)}▢`;
    at = cut.end;
  }
  return squeeze(said + code.slice(at, n.end));
}

/** 属性の値。`{…}` で包んであれば、中の式 */
const valueOf = (a) => (a.value?.type === "JSXExpressionContainer" ? a.value.expression : a.value);

/**
 * コードを、処理のかけらに分ける。
 * @returns {{ own: string, kind: string, text: string, name: string, start: number, end: number }[]}
 */
function pieces(code, program) {
  const out = [];
  const text = (n) => squeeze(code.slice(n.start, n.end));
  const put = (own, kind, said, n, name = "") => out.push({ own, kind, text: said, name, start: n.start, end: n.end });
  const nothing = () => {};

  /** `{...渡す物}`。決まった値だけの style(…) は見た目 */
  const spread = (a, tag, own) => {
    const c = a.argument;
    const look = c.type === "CallExpression" && text(c.callee) === "style" && c.arguments.every(isFixed);
    if (!look) put(own, "渡す物", text(a), a, tag);
  };
  const attribute = (a, tag, own) => {
    const k = text(a.name);
    const v = valueOf(a);
    if (LOOK.test(k) && (isFixed(v) || STYLE.test(k))) return;
    if (!v || isFixed(v)) return void put(own, k, v ? text(v) : "true", a, tag);
    put(own, k, ELEMENTS.has(v.type) ? "▢" : bone(code, v), v, tag);
    go(v, own);
  };
  const usual = (n, own) => {
    if (STATEMENT.test(n.type) && n.type !== "BlockStatement") put(own, "文", bone(code, n), n);
    if (isFunction(n) && n.body && !BLOCKS.has(n.body.type)) put(own, "すぐ返す", bone(code, n.body), n.body);
    each(n, (c) => go(c, own));
  };
  /** 節の種類ごとの、特別な扱い。無い種類は usual */
  const special = {
    ImportDeclaration: nothing,
    TSInterfaceDeclaration: nothing,
    TSTypeAliasDeclaration: nothing,
    JSXText: nothing,
    ExportNamedDeclaration: (n, own) => (n.declaration ? go(n.declaration, own) : usual(n, own)),
    ExportDefaultDeclaration: (n, own) => (isFunction(n.declaration) ? go(n.declaration, own) : usual(n, own)),
    // 部品を入れた変数は、文として数えない（中の差で必ず変わるので）
    VariableDeclaration: (n, own) => (n.declarations.some(isPart) ? each(n, (c) => go(c, own)) : usual(n, own)),
    VariableDeclarator: (n, own) => (isPart(n) ? go(n.init, n.id.name) : usual(n, own)),
    FunctionDeclaration: (n, own) => usual(n, n.id ? n.id.name : own),
    JSXOpeningElement: (n, own) => {
      const tag = text(n.name);
      for (const a of n.attributes) (a.type === "JSXSpreadAttribute" ? spread : attribute)(a, tag, own);
    },
    JSXExpressionContainer: (n, own) => {
      const x = n.expression;
      // 決まった文字は見た目。数は処理（個数や金額かもしれない）
      if (x.type === "JSXEmptyExpression" || (isFixed(x) && typeof x.value !== "number")) return;
      put(own, "出す中身", bone(code, x), x);
      go(x, own);
    },
  };
  const go = (n, own) => (special[n.type] ?? usual)(n, own);
  go(program, OUTSIDE);
  return out;
}

/** 要素の中の文字（すぐ下の要素の文字まで）。どのボタンかを言うのに使う */
function wordsOf(code, n) {
  const said = (c) => {
    if (c.type === "JSXText") return c.value;
    if (c.type === "JSXElement") return c.children.filter((x) => x.type === "JSXText").map((x) => x.value).join("");
    const x = c.type === "JSXExpressionContainer" ? c.expression : null;
    return x && x.type !== "JSXEmptyExpression" && !isFunction(x) ? code.slice(x.start, x.end) : "";
  };
  return squeeze(n.children.map(said).join("")).slice(0, 60);
}

/**
 * 「どの文字の要素に、どの動きが付いているか」の組。動きがボタンどうしで入れ替わったのを見つけるのに使う。
 * @returns {{ words: string, name: string, value: string, start: number }[]}
 */
function pairs(code, program) {
  const out = [];
  const go = (n) => {
    const acts = n.type === "JSXElement" && n.closingElement ? n.openingElement.attributes.filter((a) => a.name && ACTS.test(code.slice(a.name.start, a.name.end))) : [];
    const words = acts.length > 0 ? wordsOf(code, n) : "";
    if (words) for (const a of acts) out.push({ words, name: code.slice(a.name.start, a.name.end), value: squeeze(a.value ? code.slice(a.value.start, a.value.end) : ""), start: a.start });
    each(n, go);
  };
  go(program);
  return out;
}

const keyOf = (x) => [x.own, x.kind, x.name, x.text].join("\u0001");
const sameSlot = (a, b) => a.own === b.own && a.kind === b.kind && a.name === b.name;
/** いちばん内側だけを残す（外側の文は、中の差で必ず変わるので） */
const innermost = (list) => list.filter((x) => !list.some((y) => y !== x && y.start >= x.start && y.end <= x.end && y.end - y.start < x.end - x.start));

/** 前にあって後に無いかけら（gone）と、後にだけあるかけら（come）。同じかけらは、数を合わせて消す */
function unmatched(before, after) {
  const left = new Map();
  for (const b of after) left.set(keyOf(b), [...(left.get(keyOf(b)) ?? []), b]);
  const gone = before.filter((a) => left.get(keyOf(a))?.shift() === undefined);
  return { gone: innermost(gone), come: innermost([...left.values()].flat()) };
}

/** 動きが、同じ文字の要素から別の要素へ入れ替わった所 */
function swapped(before, after, rows) {
  const out = [];
  for (const q of after) {
    const was = before.filter((p) => p.words === q.words && p.name === q.name);
    const moved = was.length > 0 && !was.some((p) => p.value === q.value) && before.some((p) => p.name === q.name && p.value === q.value);
    // かけらの差でもう言った物は、くり返さない
    if (moved && !rows.some((r) => r.now && q.value.includes(r.now))) out.push({ how: "入れ替えた", where: q.words, kind: q.name, was: was[0].value, now: q.value, at: was[0].start, code: "before" });
  }
  return out;
}

/**
 * 直す前後の、処理の差。見た目だけの直しなら、空。
 * @param {{ code: string, program: any }} before
 * @param {{ code: string, program: any }} after
 * @returns {{ how: "変えた" | "消した" | "足した" | "入れ替えた", where: string, kind: string, was?: string, now?: string, line: number }[]}
 */
function logicDiff(before, after) {
  const { gone, come } = unmatched(pieces(before.code, before.program), pieces(after.code, after.program));
  const used = new Set();
  const rows = gone.map((a) => {
    const b = come.find((y) => !used.has(y) && sameSlot(a, y));
    if (b) used.add(b);
    return { how: b ? "変えた" : "消した", where: a.name, kind: a.kind, was: a.text, ...(b ? { now: b.text } : {}), at: a.start, code: "before" };
  });
  for (const b of come) if (!used.has(b)) rows.push({ how: "足した", where: b.name, kind: b.kind, now: b.text, at: b.start, code: "after" });
  rows.push(...swapped(pairs(before.code, before.program), pairs(after.code, after.program), rows));
  const lineOf = (row) => (row.code === "before" ? before : after).code.slice(0, row.at).split("\n").length;
  return rows.map(({ at: _at, code: _code, ...row }) => ({ ...row, line: lineOf({ at: _at, code: _code }) }));
}

/** コードを読んだ木。読めないコードは null */
function program(code, file) {
  const read = parse(code, { path: file });
  return read.diagnostics.some((d) => d.severity === "error") ? null : read.program;
}
/**
 * 直す前後のコードを比べた、処理の差（11番）。見た目だけの直しなら、空。どちらかが読めないコードなら null。
 * @param {string} before
 * @param {string} after
 * @param {string} file 拡張子で読み方が決まる
 * @returns {{ how: "変えた" | "消した" | "足した" | "入れ替えた", where: string, kind: string, was?: string, now?: string, line: number }[] | null}
 */
export function changes(before, after, file) {
  const [a, b] = [program(before, file), program(after, file)];
  return a && b ? logicDiff({ code: before, program: a }, { code: after, program: b }) : null;
}
