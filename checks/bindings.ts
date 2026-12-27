// 外枠が画面に見せる命令の型 (src/data/mygo.ts) を作り直す。--check なら、古いときに元へ戻して失敗する
const file = new URL("../src/data/mygo.ts", import.meta.url);
const before = await Bun.file(file)
  .text()
  .catch(() => "");
const r = Bun.spawnSync(["mygo", "generate", "."], { cwd: Bun.fileURLToPath(new URL("..", import.meta.url)) });
if (!r.success) {
  console.error(r.stderr.toString() + r.stdout.toString());
  process.exit(1);
}
const after = await Bun.file(file).text();
if (process.argv.includes("--check") && before !== after) {
  await Bun.write(file, before);
  console.error("src/data/mygo.ts が shell/ とずれている。bun run checks/bindings.ts で作り直す");
  process.exit(1);
}
