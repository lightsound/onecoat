// アプリに包むときに、入れてある部品（node_modules）から、要る物だけを選んで写す。
// 選び方: 名前を挙げた部品と、その部品が要ると書いている部品（dependencies、optionalDependencies、peerDependencies）を、たどれるだけたどる。
// peerDependencies（使う側が一緒に入れておく約束の部品）を落とすと、アプリの中で「部品が見つからない」になる（@ui-sdk/solid が要る @ui-sdk/core）。
// 新しく取りに行かない。もう入れてある、版を固定した物だけを写す（20番）。
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, symlinkSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
type Needs = { dependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; peerDependencies?: Record<string, string> };
/** from から上へ、node_modules の中の name を探す（Nodeと同じ探し方）。top より上は見ない */
function locate(top: string, from: string, name: string): string | null {
  for (let dir = from; ; dir = dirname(dir)) {
    const at = join(dir, "node_modules", name);
    if (existsSync(join(at, "package.json"))) return realpathSync(at);
    if (dir === top || dir === dirname(dir)) return null;
  }
}
/** names と、その先で要る部品の場所（top から見た道）を、全部返す。names の部品が無ければ投げる */
export function partsFor(top: string, names: readonly string[]): string[] {
  const root = realpathSync(top);
  const seen = new Set<string>();
  const todo = names.map((name) => {
    const at = locate(root, root, name);
    if (!at) throw new Error(`部品が入っていない: ${name}`);
    return at;
  });
  for (let at = todo.pop(); at; at = todo.pop()) {
    if (seen.has(at)) continue;
    seen.add(at);
    const needs = JSON.parse(readFileSync(join(at, "package.json"), "utf8")) as Needs;
    for (const name of Object.keys({ ...needs.dependencies, ...needs.optionalDependencies, ...needs.peerDependencies })) {
      // 書いてあっても入っていない物は、ほかのOS用の部品か、入れなくてもよい約束の部品。飛ばす
      const found = locate(root, at, name);
      if (found) todo.push(found);
    }
  }
  return [...seen].map((at) => relative(root, at).split(sep).join("/")).sort();
}
/** 部品の道（node_modules/a/node_modules/b など）から、一番上の部品の名前（a や @x/a）を取り出す */
function topName(path: string): string {
  const [first = "", second = ""] = path.replace(/^node_modules\//, "").split("/");
  return first.startsWith("@") ? `${first}/${second}` : first;
}
/**
 * 選んだ部品を to/node_modules へ写し、命令への道もつなぐ。写した一番上の部品の数を返す。
 * 命令の置き場は、`.bin` ではなく `_bin` という名前にする（点で始まる名前のフォルダーは、アプリに包むときに落ちる。開くときに外枠が `.bin` に戻す。shell/packed.go）
 */
export function copyParts(top: string, to: string, names: readonly string[]): number {
  const tops = new Set(partsFor(top, names).map(topName));
  for (const name of tops) cpSync(join(top, "node_modules", name), join(to, "node_modules", name), { recursive: true, verbatimSymlinks: true });
  const bin = join(top, "node_modules", ".bin");
  mkdirSync(join(to, "node_modules", "_bin"), { recursive: true });
  for (const command of existsSync(bin) ? readdirSync(bin) : []) {
    const link = readlinkSync(join(bin, command));
    if (tops.has(topName(join("node_modules", ".bin", link).split(sep).join("/")))) symlinkSync(link, join(to, "node_modules", "_bin", command));
  }
  return tops.size;
}
