// どの式が動いたかの印を、作りかえる前のコードに入れる（基準を作るときだけ）
import { createRequire } from "node:module"; const ts = createRequire("/tmp/ts5/")("typescript");
const isFn = (n) => ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n);
export function mark(code, f) { const sf = ts.createSourceFile(f, code, 99, true, 4), ins = [], ids = []; const id = (n) => { const a = n.getStart(sf); ids.push([a, n.end]); return `__c("${f}",${a},${n.end})`; };
  const wrap = (n) => { ins.push([n.getStart(sf), 1, `(${id(n)},(`, n.end - n.getStart(sf)]); ins.push([n.end, 0, "))", n.end - n.getStart(sf)]); }; const plain = (e) => ts.isIdentifier(e) || ts.isStringLiteralLike(e) || ts.isNumericLiteral(e) || isFn(e);
  (function go(n) { if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isImportDeclaration(n)) return;
    if (ts.isStatement(n) && n.parent && ts.isBlock(n.parent) && !ts.isFunctionDeclaration(n)) ins.push([n.getStart(sf), 1, id(n) + ";", 1e9]);
    if (ts.isStatement(n) && n.parent && ts.isIfStatement(n.parent) && !ts.isBlock(n)) { ins.push([n.getStart(sf), 1, `{${id(n)};`, 1e9]); ins.push([n.end, 0, "}", 1e9]); }
    if (ts.isArrowFunction(n) && !ts.isBlock(n.body)) wrap(ts.isParenthesizedExpression(n.body) ? n.body.expression : n.body);
    if (ts.isJsxExpression(n) && n.expression && !plain(n.expression)) wrap(n.expression);
    if (ts.isConditionalExpression(n)) { wrap(n.whenTrue); wrap(n.whenFalse); }
    if (ts.isBinaryExpression(n) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind)) wrap(n.right);
    ts.forEachChild(n, go); })(sf);
  // 同じ位置: 閉じを先に。開きは外側（長い）から、閉じは内側（短い）から
  ins.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[1] ? b[3] - a[3] : a[3] - b[3])); let out = "", at = 0; for (const [p, , t] of ins) { out += code.slice(at, p) + t; at = p; } return { code: out + code.slice(at), ids }; }
export const plugin = () => ({ name: "mark", enforce: "pre", transform(code, id) {  const m = id.match(/\/app\/(pages\/\w+\.tsx)$/); return m && process.env.COV ? { code: mark(code, m[1]).code, map: null } : undefined; } });
