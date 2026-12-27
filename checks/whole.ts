// 組み立てた画面と本体を、本物の外枠と窓でつないで1回通す
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = Bun.fileURLToPath(new URL("..", import.meta.url));
// 毎回、新しい場所に記録を作る。本物の記録に、試しの相談を混ぜないため
const tmp = mkdtempSync(join(tmpdir(), "onecoat-whole-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
const go = (cmd: string[], env: Record<string, string> = {}) => {
  const r = Bun.spawnSync(cmd, { cwd: root, env: { ...process.env, ...env }, timeout: 60_000 });
  if (r.success) return;
  console.error(cmd.join(" "), "\n", r.stdout.toString().slice(0, 3000), r.stderr.toString().slice(0, 3000));
  process.exit(1);
};
go(["vp", "build", "--logLevel", "error"]);
go(["bun", "build", "core/main.ts", "--target=bun", "--outfile=build/core.js"]);
go(["go", "build", "-o", "build/shell", "./shell"]);
const window = process.platform === "linux" ? ["xvfb-run", "-a", "dbus-run-session"] : [];
go([...window, root + "build/shell"], {
  DIST: root + "dist",
  CORE: root + "build/core.js",
  STORE: join(tmp, "store.db"),
  SELFTEST: "1",
  MIRROR: root + "mirror/fixture",
  MIRROR_HOST: root + "mirror/host.mjs",
  SELFTEST_FRAMES: "fixture",
  // 確かめ用アプリは、どの道でも同じ画面を返す。12枚並べる
  MIRROR_PATHS: Array.from({ length: 12 }, (_, i) => `/p${i}`).join(","),
});
