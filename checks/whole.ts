// 組み立てた画面と本体を、本物の外枠と窓でつないで1回通す
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = Bun.fileURLToPath(new URL("..", import.meta.url));
// 毎回、新しい場所に記録を作る。本物の記録に、試しの相談を混ぜないため
const tmp = mkdtempSync(join(tmpdir(), "onecoat-whole-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
// 映す相手は、確かめ用アプリの写し（確かめの中で1か所直すので、元は触らない）。部品はOnecoatの物を借りる
const app = join(tmp, "app");
cpSync(root + "mirror/fixture", app, { recursive: true });
symlinkSync(root + "node_modules", join(app, "node_modules"));
const go = (cmd: string[], env: Record<string, string> = {}) => {
  const r = Bun.spawnSync(cmd, { cwd: root, env: { ...process.env, ...env }, timeout: 120_000 });
  if (r.success) {
    const told = r.stdout
      .toString()
      .split("\n")
      .filter(
        (l) =>
          l.startsWith("直して保存してから") ||
          l.startsWith("指紋") ||
          l.startsWith("守り") ||
          l.startsWith("使い回し") ||
          l.startsWith("枠") ||
          l.startsWith("止める") ||
          l.startsWith("指す") ||
          l.startsWith("見た目") ||
          l.startsWith("状態"),
      );
    if (told.length > 0) console.log(told.join("\n"));
    return;
  }
  console.error(cmd.join(" "), "\n", r.stdout.toString().slice(-3000), r.stderr.toString().slice(0, 3000));
  process.exit(1);
};
go(["vp", "build", "--logLevel", "error"]);
go(["bun", "build", "core/main.ts", "--target=bun", "--outfile=build/core.js"]);
// 確かめ用のコード（shell/selftest.go）は、印を付けたときだけ組み込まれる。配るアプリには入らない
go(["go", "build", "-tags", "selftest", "-o", "build/shell", "./shell"]);
const window = process.platform === "linux" ? ["xvfb-run", "-a", "dbus-run-session"] : [];
go([...window, root + "build/shell"], {
  DIST: root + "dist",
  CORE: root + "build/core.js",
  STORE: join(tmp, "store.db"),
  SELFTEST: "1",
  MIRROR: app,
  MIRROR_TALK: "1",
  SELFTEST_EDIT: join(app, "src", "main.tsx"),
  MIRROR_HOST: root + "mirror/host.mjs",
  SELFTEST_FRAMES: "fixture",
  // 確かめ用アプリは、どの道でも同じ画面を返す。12枚並べる
  MIRROR_PATHS: Array.from({ length: 12 }, (_, i) => `/p${i}`).join(","),
});
