// 型を読んで「どんな値が来るはずか」を書き出す（TypeScript 7.1 の公式API）
import { API, TypeFlags as F } from "typescript/sync";
export function shapes(config, files, only = () => true) {
  const api = new API({ cwd: process.cwd() }), project = api.createSnapshot({ openProjects: [config] }).getProjects()[0], c = project.checker, out = {};
  const shape = (t, d = 0) => {
    if (d > 8) return { k: "any" };
    if (t.flags & (F.BooleanLiteral | F.StringLiteral | F.NumberLiteral)) return { k: "lit", v: t.value };
    if (t.flags & F.Boolean) return { k: "bool" };
    if (t.flags & F.Union) { const of = t.getTypes().map((x) => shape(x, d + 1)); return of.length === 1 ? of[0] : { k: "union", of }; }
    if (t.flags & F.StringLike) return { k: "str" }; if (t.flags & F.NumberLike) return { k: "num" }; if (t.flags & (F.Undefined | F.Void)) return { k: "none" }; if (t.flags & F.Null) return { k: "null" };
    if (t.flags & F.Intersection && t.getTypes().some((x) => x.flags & F.StringLike)) return { k: "str" }; // 印つきの文字（Convexの Id など）
    if (c.isArrayType(t)) return { k: "arr", of: shape(c.getTypeArguments(t)[0], d + 1) };
    const call = t.getCallSignatures?.()[0]; if (call && d > 0) return { k: "fn" }; if (call) { const r = call.getReturnType(); return { k: "fn", args: d < 2 ? call.getParameters().map((p) => p.name) : [], r: shape(c.getAwaitedType(r) ?? r, d + 1) }; }
    if (t.flags & (F.Object | F.Intersection)) return { k: "obj", n: t.getAliasSymbol?.()?.name ?? t.getSymbol?.()?.name ?? "", p: Object.fromEntries(t.getProperties().map((p) => [p.name, shape(c.getTypeOfSymbol(p), d + 1)])) };
    return { k: "any" };
  };
  for (const f of files) out[f] = Object.fromEntries(c.getExportsOfModule(c.getSymbolAtLocation(project.program.getSourceFile(f))).filter((s) => only(s.name)).map((s) => [s.name, s.valueDeclaration ? shape(c.getTypeOfSymbol(s)) : shape(c.getDeclaredTypeOfSymbol(s))]));
  api.close?.(); return out;
}
