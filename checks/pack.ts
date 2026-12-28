// アプリに包む（12番、22番）。ダブルクリックで開ける形（Macでは Onecoat.app）を build/app に作る。
// 使い方: bun run checks/pack.ts [--selftest]   （`bun checks/…` だと mygo が見つからない）
//   --selftest: 確かめ用のコード入りで組み立てる（自動の確かめ用。人に渡す物には付けない）
// 中に入れる物（Contents/Resources の下）:
//   core          本体を1つにまとめた実行ファイル。Bunが入っていないMacでも動く（1番）
//   mirror/       映すアプリを起こす役。Macに入っているNodeで動く（Nodeは入れない。12番）
//   sample/       見本アプリ。開いたとき、直せる写しをOnecoatの置き場に作って映す（shell/packed.go）
//   node_modules/ 見本アプリと、起こす役が使う部品だけ
// 作るOSでしか動かない物ができる（本体と、部品の中の機械語）。Mac用はMacで作る。
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { copyParts } from "./pack-parts";
const root = Bun.fileURLToPath(new URL("..", import.meta.url));
const pack = join(root, "build", "pack");
// 見本アプリ（samples/tournament）が読む部品。見本アプリは自分の package.json に部品を書いていないので、ここに書く
const SAMPLE_PARTS = [
  "vite-plus",
  "vite",
  "@solidjs/vite-plugin",
  "@tailwindcss/vite",
  "tailwindcss",
  "solid-js",
  "@solidjs/web",
  "@solidjs/router",
  "@ui-sdk/solid",
];
// 映すアプリを起こす役（mirror/）が読む、Onecoatの部品
const MIRROR_PARTS = ["yuku", "magic-string", "axe-core"];
// 見本アプリの、並べる画面（docs/mac-trial.md と同じ3枚）
const SAMPLE_PATHS = "/s/winter,/s/broken,/nowhere";
function run(cmd: string[], env: Record<string, string> = {}): boolean {
  console.log("$", cmd.join(" "));
  return Bun.spawnSync(cmd, { cwd: root, env: { ...process.env, ...env }, stdout: "inherit", stderr: "inherit" }).success;
}
function must(cmd: string[], env: Record<string, string> = {}) {
  if (!run(cmd, env)) process.exit(1);
}
/** まとめた本体が起きて、最初の言葉（ready）を言うか */
async function wakes(core: string): Promise<boolean> {
  const child = Bun.spawn([core], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  const late = setTimeout(() => child.kill(), 10_000);
  const { value } = await child.stdout.getReader().read();
  clearTimeout(late);
  child.kill();
  return new TextDecoder().decode(value).includes('"ready"');
}
/**
 * 本体を1つの実行ファイルにまとめる。先に事前コンパイル（--aot）を試し、起きなければ普通のBun入りにする（1番に書いてある逃げ道）。
 * どちらも、置かれた場所の .env と bunfig.toml を勝手に読まない形にする（本番の値を拾わないように。10番）。
 */
async function buildCore(): Promise<string> {
  if (await compiles(["--aot"])) return "事前コンパイル";
  console.log("事前コンパイルした本体は、作れないか、起きない。普通のBun入りにする");
  if (await compiles([])) return "普通のBun入り";
  return process.exit(1);
}
/** 本体をまとめて、起きるかを見る。more は、足す印 */
async function compiles(more: string[]): Promise<boolean> {
  const core = join(pack, "core");
  const built = run(["bun", "build", "core/main.ts", "--compile", ...more, "--no-compile-autoload-dotenv", "--no-compile-autoload-bunfig", "--outfile", core]);
  return built && (await wakes(core));
}
function copyMirror() {
  mkdirSync(join(pack, "mirror"), { recursive: true });
  for (const file of readdirSync(join(root, "mirror"))) if (file.endsWith(".mjs")) cpSync(join(root, "mirror", file), join(pack, "mirror", file));
}
function copySample() {
  cpSync(join(root, "samples", "tournament"), join(pack, "sample", "tournament"), { recursive: true });
  writeFileSync(join(pack, "sample", "paths"), SAMPLE_PATHS + "\n");
}
rmSync(pack, { recursive: true, force: true });
rmSync(join(root, "build", "app"), { recursive: true, force: true });
mkdirSync(pack, { recursive: true });
const core = await buildCore();
copyMirror();
copySample();
const parts = copyParts(root, pack, [...SAMPLE_PARTS, ...MIRROR_PARTS]);
console.log(`本体: ${core} / 部品: ${parts}個`);
const os = process.platform === "darwin" ? "darwin" : "linux";
const cpu = process.arch === "arm64" ? "arm64" : "amd64";
// 確かめ用のコードは、印 selftest を付けたときだけ入る（shell/checks_on.go）
const tags: Record<string, string> = process.argv.includes("--selftest") ? { GOFLAGS: "-tags=selftest" } : {};
must(["mygo", "build", "-platform", `${os}/${cpu}`, "-skip-dmg", "-o", "build/app"], { ONECOAT_PACK: pack, ...tags });
