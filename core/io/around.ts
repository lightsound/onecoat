// 指した部品のまわり（19番）を、相手のリポジトリから読む。読むだけで、何も書かない。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { around, NOTHING, type Around, type Recent } from "../rules/around";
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
