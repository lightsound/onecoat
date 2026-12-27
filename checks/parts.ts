// 部品の検査を、全部の確かめの中で動かす。「許可が要る」は失敗ではないので、文を出して通す。止めるのは「止めた」だけ
const root = Bun.fileURLToPath(new URL("..", import.meta.url));
const r = Bun.spawnSync(["bun", "checks/parts-check.ts"], { cwd: root, timeout: 60_000 });
const said = r.stdout.toString() + r.stderr.toString();
console.log(said.trim());
// 0 = 通った、2 = 許可が要る（人がOKした物かは、PRで人が見る）。ほかは全部止める
process.exit(r.exitCode === 0 || r.exitCode === 2 ? 0 : 1);
