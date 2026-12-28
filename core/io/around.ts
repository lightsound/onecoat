// 指した部品のまわり（19番）を、相手のリポジトリから読む。読むだけで、何も書かない。
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { around, NOTHING, wantable, type Around, type Recent, type Wanted } from "../rules/around";
/** 読むファイルの数と、1つの大きさの上限。大きなリポジトリで、頼むたびに待たせないため */
const MOST = 3000;
const BIG = 200_000;
const SKIP = new Set(["node_modules", "dist", "build", ".git"]);
/** root の下の dir から下の、ファイルの道（root からの物）を、MOST 個まで並べる。読まないフォルダーは飛ばす */
function listFiles(root: string, dir: string, found: string[] = []): string[] {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (found.length >= MOST) break;
    if (e.isFile()) found.push(`${dir}/${e.name}`);
    else if (e.isDirectory() && !SKIP.has(e.name)) listFiles(root, `${dir}/${e.name}`, found);
  }
  return found;
}
/** root の下の src から、コード（.ts .tsx .js .jsx）と、仕様の文（.md）を読む。道は root からの物。大きすぎるファイルは読まない */
function readTree(root: string): { codes: Map<string, string>; specs: Map<string, string> } {
  const small = listFiles(root, "src").filter((path) => statSync(join(root, path)).size <= BIG);
  const read = (paths: string[]) => new Map(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
  return { codes: read(small.filter((path) => /\.(tsx|ts|jsx|js)$/.test(path))), specs: read(small.filter((path) => path.endsWith(".md"))) };
}
/** file（root からの道）のまわりを集める。読めなければ、何も無いことにして、理由を記録に出す（直しは止めない） */
export function readAround(root: string, file: string, recent: readonly Recent[]): Around {
  try {
    const { codes, specs } = readTree(root);
    return around(file, codes, specs, recent);
  } catch (why) {
    console.error("指した部品のまわりを読めない（見せずに頼む）:", String(why));
    return { ...NOTHING, recent };
  }
}
/** 1つ読む。リポジトリの外を指す近道（リンク）や、大きすぎる物は読まない */
function readOne(root: string, file: string): string | null {
  try {
    const real = realpathSync(join(root, file));
    const inside = real.startsWith(realpathSync(root) + sep);
    return inside && statSync(real).size <= BIG ? readFileSync(real, "utf8") : null;
  } catch (why) {
    console.error("AIが名指ししたファイルを読めない（見せずに進む）:", file, String(why));
    return null;
  }
}
/** AIが名指ししたファイルを読む（19番の「足りないとき」）。見せてよい種類だけ。見せない物は、道だけを code: null で返す */
export function readWanted(root: string, paths: readonly string[]): Wanted[] {
  const ok = new Set(wantable(paths));
  return [...new Set(paths)].slice(0, 6).map((file) => ({ file, code: ok.has(file.trim()) ? readOne(root, file.trim()) : null }));
}
