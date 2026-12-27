// UIの決まりを止める検査（許可リスト方式）。oxlint の jsPlugins から読む。
// ui/ の中だけに当てる。書いてよいものを並べ、ほかは全部止める。
// 決まり1つが、下の1つの塊。どの決まりにも checks/rules.test.ts に「止まる」「通る」のテストがある。
import fs from "node:fs";
import path from "node:path";

// ---- どの決まりでも使う小さな道具

const slashes = (p) => p.replace(/\\/g, "/");

// 「..」と「.」をたどって、読み込む相手の場所を出す。from は、読み込む側のファイルがあるフォルダー
const follow = (from, spec) => {
  const to = [...from];
  for (const s of spec.split("/")) {
    if (s === "..") to.pop();
    else if (s !== ".") to.push(s);
  }
  return to;
};

const isNumber = (n) => n?.type === "Literal" && typeof n.value === "number";
const isZeroOrOne = (n) => isNumber(n) && [0, 1].includes(n.value);

// 名前.名前 と 名前["名前"] の、右の名前
const memberName = (n) => n.property?.name ?? n.property?.value;

// 大きさを書く属性。この中の計算は、見せ方の計算として見逃す
const SIZE_ATTRS = ["style", "d", "viewBox", "width", "height"];
const COMPARE = ["<", ">", "<=", ">="];

// ---- imports: UIが読み込めるのは、ui/ の中と、画面に出すための部品だけ

const PKG = ["solid-js", "@ui-sdk/solid"]; // 画面に出すための部品だけ

// 地図やグラフなど外の部品。package.json の uiParts に名前を並べた物だけ、parts/ と lib/ で包んで使う
const EXTRA = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")).uiParts ?? [];
  } catch {
    return [];
  }
})();

const isUiFile = (p) => /\.ui(\.tsx)?$|\.stories(\.ts)?$|(^|\/)(types|samples)(\.ts)?$/.test(p);

// 読み込む相手（./ や ../ で始まる物）が、同じ ui/ の中にあるか
const inside = (file, spec) => {
  // ui/ の外に置いた .ui.tsx と .stories.ts は、UIのファイル（.ui、.stories、types、samples）だけを読める
  if (/\.ui\.tsx$|\.stories\.ts$/.test(file) && !/\/ui\//.test(file)) return isUiFile(spec);
  const parts = slashes(file).split("/");
  const ui = parts.lastIndexOf("ui");
  const to = follow(parts.slice(0, -1), spec);
  return to.length > ui && to.slice(0, ui + 1).join("/") === parts.slice(0, ui + 1).join("/");
};

const okImport = (file, spec) => {
  if (typeof spec !== "string") return false;
  if (spec.startsWith(".")) return inside(file, spec);
  const allowed = /\/ui\/(parts|lib)\//.test(file) ? [...PKG, ...EXTRA] : PKG;
  return allowed.some((p) => spec === p || spec.startsWith(p + "/"));
};

// solid-js か react かだけが違う
const imports = {
  create(c) {
    const file = c.filename ?? c.getFilename();
    const check = (node, spec) => {
      if (okImport(file, spec)) return;
      c.report({
        node,
        message: `UIから読み込めるのは、ui/ の中、solid-js、@ui-sdk/solid だけ（${spec ?? "決まった文字でない名前"}）。データや処理は app/ に置き、値と関数を props で受け取る。`,
      });
    };
    return {
      ImportDeclaration(n) {
        check(n, n.source.value);
      },
      ExportNamedDeclaration(n) {
        if (n.source) check(n, n.source.value);
      },
      ExportAllDeclaration(n) {
        check(n, n.source.value);
      },
      ImportExpression(n) {
        check(n, n.source.value);
      },
      MetaProperty(n) {
        if (n.meta.name === "import") c.report({ node: n, message: "UIは import.meta（環境変数など）を読まない。" });
      },
    };
  },
};

// ---- globals: UIが使える「どこからでも使える名前」は、この一覧だけ

const GLOBALS = new Set([
  // 値と計算
  ..."undefined NaN Infinity Math Number String Boolean Array Object JSON Intl Map Set Date RegExp Symbol BigInt Error Promise".split(" "),
  ..."isNaN isFinite parseInt parseFloat encodeURIComponent console structuredClone".split(" "),
  // 画面の大きさと見た目を知る
  ..."ResizeObserver IntersectionObserver matchMedia getComputedStyle CSS".split(" "),
  // 画面の要素の種類
  ..."Element HTMLElement HTMLInputElement HTMLTextAreaElement HTMLSelectElement HTMLFormElement HTMLButtonElement".split(" "),
  ..."HTMLDivElement HTMLDialogElement HTMLImageElement SVGElement".split(" "),
  // 操作の知らせ
  ..."Event MouseEvent KeyboardEvent PointerEvent FocusEvent InputEvent".split(" "),
  // 受け取ったファイルや値の形
  ..."File FileList Blob FormData URL DOMRect DataTransfer".split(" "),
  // 次のコマまで待つ
  ..."queueMicrotask requestAnimationFrame cancelAnimationFrame".split(" "),
  // そのほかの操作の知らせと、要素の種類
  ..."WheelEvent TouchEvent DragEvent ClipboardEvent HTMLCanvasElement HTMLVideoElement SVGSVGElement Node".split(" "),
]);

// document は、この3つだけ使える
const DOCUMENT_OK = ["addEventListener", "removeEventListener", "activeElement"];

const globals = {
  create(c) {
    return {
      "Program:exit"() {
        const scope = c.sourceCode.scopeManager.globalScope;
        // このファイルの中で作っていない名前を、全部集める
        const refs = new Set(scope.through);
        for (const v of scope.variables) {
          if (!v.defs.length) for (const r of v.references) refs.add(r);
        }
        for (const r of refs) {
          const name = r.identifier.name;
          // 型としてだけ使うのはよい
          if (r.isTypeReference && !r.isValueReference) continue;
          const parent = r.identifier.parent;
          if (name === "document" && parent?.type === "MemberExpression" && DOCUMENT_OK.includes(parent.property.name)) continue;
          if (GLOBALS.has(name) || r.resolved?.defs?.length) continue;
          c.report({
            node: r.identifier,
            message: `UIでは ${name} を使わない。通信、保存、URL、時計は app/ に置き、結果だけを props で受け取る。`,
          });
        }
      },
    };
  },
};

// ---- clock: UIは、時刻、乱数、見る人の環境を自分で読まない

const isDateOrMath = (n) => ["Date", "Math"].includes(n?.name);

const clock = {
  create(c) {
    return {
      // new Date()
      NewExpression(n) {
        if (n.callee.name === "Date" && !n.arguments.length) c.report({ node: n, message: "UIは今の時刻を自分で読まない。app/ から props で受け取る。" });
      },
      // const { now } = Date
      VariableDeclarator(n) {
        if (n.id.type === "ObjectPattern" && isDateOrMath(n.init)) c.report({ node: n, message: "Date と Math から関数を取り出さない。" });
      },
      MemberExpression(n) {
        const name = memberName(n);
        // 要素から、窓や文書へさかのぼる道
        if (["ownerDocument", "defaultView", "baseURI"].includes(name)) c.report({ node: n, message: `UIでは ${name} を使わない。` });
        // Date["now"] のように書くと、下の Date.now() の止めをすり抜ける
        if (n.computed && isDateOrMath(n.object)) c.report({ node: n, message: "Date と Math は、名前をそのまま書く。" });
      },
      CallExpression(n) {
        const object = n.callee.object?.name;
        const method = n.callee.property?.name;
        const noArgs = !n.arguments.length;
        // Date() と、何も渡さない format()。どちらも今の時刻になる
        if (n.callee.name === "Date" || (/^format(ToParts)?$/.test(method ?? "") && noArgs)) c.report({ node: n, message: "UIは今の時刻を自分で読まない。" });
        if (/^toLocale(Date|Time)?String$/.test(method ?? "") && noArgs) {
          c.report({ node: n, message: "言語を決めずに書くと、見る人の環境で文が変わる。言語を渡す。" });
        }
        if ((object === "Date" && method === "now") || (object === "Math" && method === "random")) {
          c.report({ node: n, message: `UIは ${object}.${method}() を使わない。同じ値なら同じ見た目になるようにする。` });
        }
      },
    };
  },
};

// ---- tags: UIに置かないタグと属性

const NO_TAGS = ["iframe", "script", "object", "embed", "link"];
const IMAGE_ATTRS = ["src", "srcset", "poster"];
const NO_ATTRS = ["innerHTML", "action", "formaction", "ping"];

// 属性に書いてある文字。"…" と {"…"} はその文字、{`…${x}…`} は最初の ${ の前まで。文字でなければ null
const writtenText = (value) => {
  if (value?.type === "Literal") return value.value;
  const e = value?.expression;
  if (e?.type === "TemplateLiteral") return e.quasis[0].value.raw;
  if (e?.type === "Literal") return e.value;
  return null;
};

const tags = {
  create(c) {
    // 映す枠の <iframe> は、この1ファイルだけ（2番、3番）
    const frameFile = /\/ui\/parts\/Frame\.tsx$/.test(slashes(c.filename ?? ""));
    return {
      JSXOpeningElement(n) {
        const tag = n.name.name;
        if (tag === "iframe" && frameFile) return;
        if (NO_TAGS.includes(tag)) c.report({ node: n, message: `UIに <${tag}> を置かない。` });
      },
      JSXAttribute(n) {
        const attr = n.name.name;
        // 小文字で始まるHTMLのタグだけを見る。部品に渡す値は見ない
        if (!/^[a-z]/.test(n.parent.name.name ?? "")) return;
        const text = writtenText(n.value);
        const source = () => c.sourceCode.getText(n.value ?? n);
        const literal = n.value?.type === "Literal";

        // 文字をつないで作った行き先（"/s/" + id など）
        if (attr === "href" && typeof text !== "string" && /["`](\/(?!["`]\s*\))|https?:)/.test(source())) {
          c.report({ node: n, message: "行き先を画面で組み立てない。app/ から href を props で受け取る。" });
        }
        // 文字をつないで作った外の画像
        if (IMAGE_ATTRS.includes(attr) && !literal && /["`]https?:/.test(source())) {
          c.report({ node: n, message: "外の画像の住所を画面で組み立てない。" });
        }
        if (attr === "method") c.report({ node: n, message: "UIに method を書かない。" });
        // そのまま書いた行き先（/ か http で始まる物）
        if (attr === "href" && typeof text === "string" && /^(\/|https?:)/.test(text)) {
          c.report({ node: n, message: "行き先を画面に書かない。app/ から href を props で受け取る。" });
        }
        if (NO_ATTRS.includes(attr)) c.report({ node: n, message: `UIに ${attr} を書かない。意図は on… の関数で外へ伝える。` });
        // そのまま書いた外の画像
        if (IMAGE_ATTRS.includes(attr) && literal && /^https?:/.test(n.value.value)) {
          c.report({ node: n, message: "外の画像の住所を直接書かない。props で受け取る。" });
        }
      },
    };
  },
};

// ---- maybe-logic: 止めずに知らせるだけ: 業務の計算らしいもの

const maybeLogic = {
  create(c) {
    const hint = (n, what) => c.report({ node: n, message: `業務の計算かもしれない: ${what}。料金、割引、期限、権限の判定なら app/ へ移す。` });
    let inSize = 0; // 大きさを書く属性の中にいる間は、1以上
    return {
      JSXAttribute(n) {
        if (SIZE_ATTRS.includes(n.name.name)) inSize++;
      },
      "JSXAttribute:exit"(n) {
        if (SIZE_ATTRS.includes(n.name.name)) inSize--;
      },
      BinaryExpression(n) {
        if (inSize) return;
        if (["*", "/", "%"].includes(n.operator)) hint(n, `「${n.operator}」の計算`);
        // 0や1との比べ（あるか、無いか）は知らせない
        if (COMPARE.includes(n.operator) && !isZeroOrOne(n.right) && !isZeroOrOne(n.left)) hint(n, "大小の比べ");
      },
    };
  },
};

// ---- no-markup: app/ 用: 処理だけの場所にHTMLや見た目を書かない

const noMarkup = {
  create(c) {
    return {
      JSXOpeningElement(n) {
        const tag = n.name.name;
        if (typeof tag === "string" && /^[a-z]/.test(tag)) {
          c.report({ node: n, message: `app/ に <${tag}> を書かない。見た目は ui/ の画面か部品に置き、値を渡す。` });
        }
      },
      JSXAttribute(n) {
        if (["class", "style"].includes(n.name.name)) c.report({ node: n, message: `app/ に ${n.name.name} を書かない。見た目は ui/ に置く。` });
      },
    };
  },
};

// ---- no-io: data/ の外では通信と保存を使わない

const IO = new Set(["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "localStorage", "sessionStorage", "indexedDB"]);
const IO_PACKAGES = /^(convex|spacetimedb|@supabase|axios|ky)(\/|$)/;

const noIo = {
  create(c) {
    return {
      // fetch(…) のように、名前をそのまま使う
      "Program:exit"() {
        for (const r of c.sourceCode.scopeManager.globalScope.through) {
          if (IO.has(r.identifier.name) && !r.resolved) c.report({ node: r.identifier, message: `${r.identifier.name} は data/ だけで使う。` });
        }
      },
      // window.fetch のように、何かの中から取り出す
      MemberExpression(n) {
        const name = memberName(n);
        if (IO.has(name) || name === "sendBeacon") c.report({ node: n, message: `${name} は data/ だけで使う。` });
      },
      // 通信の部品
      ImportDeclaration(n) {
        if (IO_PACKAGES.test(n.source.value)) c.report({ node: n, message: `${n.source.value} は data/ だけで使う。` });
      },
    };
  },
};

// ---- no-ui: data/ は画面を知らない

const noUi = {
  create(c) {
    return {
      ImportDeclaration(n) {
        const spec = n.source.value;
        const looksLikeUi = /\/(parts|screens|pages|app|lib|text)\//.test(spec);
        const isScreenTypes = /\/ui\/screens\/[^/]+\/([^/]+\.)?types$/.test(spec);
        if (looksLikeUi && !isScreenTypes) c.report({ node: n, message: "data/ から読み込めるのは ui/ の型だけ。画面や部品は読み込まない。" });
      },
    };
  },
};

// ---- place: 3つ以外の場所、.js、data/ や lib/ の .tsx を止める

const PLACES = /^(ui\/(screens|parts|lib|text)\/|ui\/(types|samples)\.ts$|app\/|data\/|main\.tsx$|[\w-]+\.d\.ts$)/;

const place = {
  create(c) {
    const file = slashes(c.filename ?? "");
    // src/ より下の道。src/ の外のファイルは見ない
    const under = file.match(/\/src\/(.*)$/)?.[1] ?? file.match(/^src\/(.*)$/)?.[1];
    return {
      Program(n) {
        const no = (message) => c.report({ node: n, message });
        if (!under) return;
        if (!PLACES.test(under)) no("この場所は使わない。見た目は ui/、処理は app/、通信と保存は data/ に置く。");
        if (/\.(js|jsx|mjs|cjs)$/.test(under)) no("TypeScript で書く。");
        if (/^(data|ui\/lib)\/.*\.tsx$/.test(under)) no("ここには .tsx を置かない。表示する物は ui/ に置く。");
      },
    };
  },
};

// ---- no-module-state: ファイルの一番外に、変わる値を置かない

const noModuleState = {
  create(c) {
    return {
      "Program > VariableDeclaration"(n) {
        if (n.kind !== "const") c.report({ node: n, message: "ファイルの一番外に、変わる値を置かない。" });
      },
    };
  },
};

// ---- borrow: 見本を画面の外で使わない。ほかの画面の中身を借りない

const borrow = {
  create(c) {
    const file = slashes(c.filename ?? "");
    const folder = file.split("/").slice(0, -1);
    const myScreen = file.match(/\/ui\/screens\/([^/]+)\//)?.[1];
    const check = (n) => {
      const spec = n.source?.value;
      if (typeof spec !== "string") return;
      // 見本（samples）を読めるのは、.stories.ts、.test.ts、samples.ts だけ
      if (/(^|\/)samples$/.test(spec) && !/\.(stories|test)\.ts$|\/samples\.ts$/.test(file)) {
        c.report({ node: n, message: "見本を本物の処理や画面で使わない。" });
      }
      // ここから下は、ui/ の中のファイルが、隣のファイルを読むときだけ。.stories.ts は見ない
      if (!spec.startsWith(".") || !/\/ui\//.test(file) || /\.stories\.ts$/.test(file)) return;
      const theirScreen = follow(folder, spec)
        .join("/")
        .match(/\/ui\/screens\/([^/]+)(\/|$)/)?.[1];
      if (theirScreen && theirScreen !== myScreen) c.report({ node: n, message: "ほかの画面の中身を借りない。2つの画面で使うなら ui/parts/ へ移す。" });
    };
    return { ImportDeclaration: check, ExportNamedDeclaration: check, ExportAllDeclaration: check };
  },
};

// ---- calc: 画面と部品では、かけ算・割り算・大小の比べをしない。見せ方の計算は ui/lib/、事業の計算は app/rules.ts へ

const SIZE_NAMES = /^(length|client[XY]|offset(Width|Height)|scroll(Top|Left|Height|Width)|client(Width|Height)|width|height|delta[XY])$/;

// 長さや大きさを見ている式か（list.length、list.length + 1、a?.length || b など）。これとの比べは、見せ方として通す
const looksAtSize = (n) => {
  if (n?.type === "MemberExpression") return SIZE_NAMES.test(n.property?.name);
  if (n?.type === "BinaryExpression") return looksAtSize(n.left) || looksAtSize(n.right);
  if (n?.type === "LogicalExpression") return looksAtSize(n.left);
  if (n?.type === "ChainExpression") return looksAtSize(n.expression);
  return false;
};

const calc = {
  create(c) {
    let inSize = 0; // 大きさを書く属性の中にいる間は、1以上
    return {
      JSXAttribute(n) {
        if (SIZE_ATTRS.includes(n.name.name)) inSize++;
      },
      "JSXAttribute:exit"(n) {
        if (SIZE_ATTRS.includes(n.name.name)) inSize--;
      },
      BinaryExpression(n) {
        if (inSize) return;
        const multiplies = ["*", "/", "%", "**"].includes(n.operator);
        // 0や1との比べ（あるか、無いか）と、長さや大きさとの比べは通す
        const compares = COMPARE.includes(n.operator) && !isZeroOrOne(n.right) && !isZeroOrOne(n.left) && !looksAtSize(n.left) && !looksAtSize(n.right);
        if (multiplies || compares) {
          c.report({
            node: n,
            message: `画面と部品では「${n.operator}」の計算をしない。位置や書き方の計算は ui/lib/ へ、料金・期限・できるかどうかは app/rules.ts へ。`,
          });
        }
      },
    };
  },
};

// ---- no-words: 画面に出る文を app/ に書かない（日本語の文字だけ見る）

const noWords = {
  create(c) {
    const check = (n, text) => {
      // ひらがな、カタカナ、漢字
      if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(text)) {
        c.report({ node: n, message: "画面に出す文を app/ に書かない。理由の名前を渡し、文は画面の .text.ts に置く。" });
      }
    };
    return {
      Literal(n) {
        if (typeof n.value === "string") check(n, n.value);
      },
      TemplateElement(n) {
        check(n, n.value.raw);
      },
    };
  },
};

// ---- まとめ

const plugin = {
  meta: { name: "ui-only" },
  rules: {
    imports,
    globals,
    clock,
    tags,
    "maybe-logic": maybeLogic,
    "no-markup": noMarkup,
    "no-io": noIo,
    "no-ui": noUi,
    place,
    "no-module-state": noModuleState,
    borrow,
    calc,
    "no-words": noWords,
  },
};

// テストのファイルは対象外
for (const rule of Object.values(plugin.rules)) {
  const make = rule.create;
  rule.create = (c) => (/\.test\.tsx?$/.test(c.filename ?? "") ? {} : make(c));
}

export default plugin;
