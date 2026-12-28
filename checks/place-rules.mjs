// ツール自身の置き場所の決まり。画面(src)の中は ui-rules.mjs、ここは箱と箱の間だけを見る
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
// 箱ごとに「読み込んでよい箱」と「読み込んでよい外の部品」
const BOX = {
  contract: { from: [], out: /^effect$/ },
  "core/rules": { from: ["contract:type"], out: null },
  "core/io": { from: ["contract:type", "core/rules", "mirror/read.mjs"], out: /^(effect(\/|$)|@effect\/|bun(:|$)|node:)/ },
  "core/": { from: ["contract", "core/rules", "core/io"], out: /^(effect(\/|$)|@effect\/|bun(:|$)|node:)/ },
  stage: { from: [], out: null },
  "src/data": { from: ["contract:type"], out: /^mygo-runtime$/ },
  "src/app": { from: ["contract:type"], out: null },
};
const TEST = /\.(test|browser\.test)\.tsx?$/;
const boxOf = (file) => { const r = path.relative(root, file).replaceAll("\\", "/"); return Object.keys(BOX).find((b) => r.startsWith(b.endsWith("/") ? b : b + "/")) ?? null; };
const PURE_NG = new Set(["fetch", "process", "Bun", "setTimeout", "setInterval", "performance", "crypto", "WebSocket", "document", "window"]);
export default { meta: { name: "place" }, rules: {
  box: { create(c) {
    const me = boxOf(c.filename); if (!me || TEST.test(c.filename)) return {};
    const see = (n, typeOnly) => {
      const s = n.source?.value; if (typeof s !== "string") return;
      const say = (t) => c.report({ node: n, message: t });
      if (!s.startsWith(".")) { if (me.startsWith("src/")) { if (me === "src/data" ? /^(effect|bun)/.test(s) : /^(effect|bun|mygo-runtime|@tool)/.test(s)) say(`${me} では ${s} を使わない。`); return; } if (!BOX[me].out?.test(s)) say(`${me} では外の部品 ${s} を使わない。`); return; }
      const to = boxOf(path.resolve(path.dirname(c.filename), s) + "/"), to2 = boxOf(path.resolve(path.dirname(c.filename), s));
      // 箱の外でも、名前を書いて許したファイルは読める（コードを読む道具 mirror/read.mjs だけ。Yukuを呼ぶ所を1つにするため）
      if (BOX[me].from?.includes(path.relative(root, path.resolve(path.dirname(c.filename), s)).replaceAll("\\", "/"))) return;
      const box = to2 ?? to; if (!box || box === me || (me.startsWith("src/") && box.startsWith("src/"))) { if (!box && !me.startsWith("src/")) say(`${me} から ${s} は読み込めない。`); return; }
      const ok = BOX[me].from; if (ok.includes(box)) return;
      if (ok.includes(box + ":type")) { if (!typeOnly) say(`${me} から ${box} は型だけ読める。import type と書く。`); return; }
      say(`${me} から ${box} は読み込めない。${box === "contract" ? "" : "言葉は contract/ に置き、つなぐのは core/main.ts か src/app。"}`);
    };
    return { ImportDeclaration(n) { see(n, n.importKind === "type" || (n.specifiers.length > 0 && n.specifiers.every((x) => x.importKind === "type"))); }, ExportNamedDeclaration(n) { see(n, n.exportKind === "type"); }, ExportAllDeclaration(n) { see(n, n.exportKind === "type"); }, ImportExpression(n) { c.report({ node: n, message: "箱の外を、あとから読み込まない。" }); } };
  } },
  pure: { create(c) {
    if (TEST.test(c.filename)) return {};
    return { "Program:exit"() { for (const r of c.sourceCode.scopeManager.globalScope.through) if (PURE_NG.has(r.identifier.name) && !r.isTypeReference) c.report({ node: r.identifier, message: `ここは計算だけ。${r.identifier.name} は core/io に置き、値を渡す。` }); }, CallExpression(n) { const o = n.callee.object?.name, m = n.callee.property?.name; if ((o === "Date" && m === "now") || (o === "Math" && m === "random")) c.report({ node: n, message: `ここは計算だけ。${o}.${m}() は値で受け取る。` }); }, NewExpression(n) { if (n.callee.name === "Date" && !n.arguments.length) c.report({ node: n, message: "ここは計算だけ。今の時刻は値で受け取る。" }); }, AwaitExpression(n) { c.report({ node: n, message: "ここは計算だけ。待つ処理は core/io に置く。" }); } };
  } },
  // 決まった書き方で並べる switch に default を書かせない（足した言葉に気づけるように）
  "no-default": { create: (c) => ({ SwitchCase(n) { if (!n.test) c.report({ node: n, message: "default を書かない。言葉が増えたとき、型の検査で気づけなくなる。" }); } }) },
  // Solidでは、propsを受け取る所で分けると、あとの変化が届かない
  "whole-props": { create: (c) => { const see = (n) => { const name = n.id?.name ?? n.parent?.id?.name; if (/^[A-Z]/.test(name ?? "") && n.params[0]?.type === "ObjectPattern") c.report({ node: n.params[0], message: "props を分けて受け取らない。props.名前 と読む（分けると画面が更新されない）。" }); }; return { FunctionDeclaration: see, FunctionExpression: see, ArrowFunctionExpression: see, VariableDeclarator(n) { if (n.id.type === "ObjectPattern" && n.init?.type === "Identifier" && n.init.name === "props") c.report({ node: n, message: "props を分けない。props.名前 と読む。" }); } }; } },
  // 失敗を、だれにも知らせずに捨てない
  "no-swallow": { create: (c) => ({ CatchClause(n) { if (!n.param) return c.report({ node: n, message: "失敗を捨てない。理由を受け取り、人に見える状態か記録に残す。" }); const [v] = c.sourceCode.getDeclaredVariables(n); if (v && !v.references.length) c.report({ node: n, message: "失敗の理由を使っていない。人に見える状態か記録に残す。" }); }, CallExpression(n) { if (n.callee.property?.name === "catch" && /^\(\s*\w*\s*\)\s*=>\s*(\{\s*\}|null|undefined)$/.test(c.sourceCode.getText(n.arguments[0] ?? n))) c.report({ node: n, message: "失敗を捨てない。" }); } }) },
  // 検査を消すコメント
  "no-off": { create: (c) => ({ Program() { for (const k of c.sourceCode.getAllComments()) if (/(oxlint|eslint)-disable|@ts-(ignore|nocheck|expect-error)|@effect-diagnostics|fallow-(ignore|override)/.test(k.value)) c.report({ loc: k.loc, message: "検査を消すコメントを書かない。" }); } }) },
} };
