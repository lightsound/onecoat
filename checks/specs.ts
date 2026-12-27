// 画面の隣の .md の1行と、隣のテストの題名が同じか。片方だけ足すと止まる
import { Glob } from "bun";
const root = Bun.fileURLToPath(new URL("..", import.meta.url)),
  bad: string[] = [];
for (const md of new Glob("src/ui/screens/*/*.md").scanSync(root)) {
  const lines = (await Bun.file(root + md).text())
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const tests = [
    ...(
      await Bun.file(root + md.replace(/\.md$/, ".browser.test.tsx"))
        .text()
        .catch(() => "")
    ).matchAll(/^test\("((?:[^"\\]|\\.)*)"/gm),
  ].map((m) => JSON.parse(`"${m[1]}"`) as string);
  for (const l of lines) if (!tests.includes(l)) bad.push(`${md}: 「${l}」を確かめるテストがない`);
  for (const t of tests) if (!lines.includes(t)) bad.push(`${md}: テスト「${t}」が仕様にない`);
}
// 仕様のない画面
for (const f of new Glob("src/ui/screens/*/").scanSync({ cwd: root, onlyFiles: false })) {
  const n = f.replace(/\/$/, "").split("/").pop()!;
  if (!(await Bun.file(`${root}src/ui/screens/${n}/${n}.md`).exists())) bad.push(`${f}: ${n}.md がない`);
}
// 動かない場所のテストと、箱の外のコード
for (const f of new Glob("**/*.{ts,tsx,go}").scanSync(root)) {
  if (/^(node_modules|dist|build|reference|samples)\//.test(f) || !f.includes("/")) continue;
  if (!/^(contract|core|src|stage|shell|checks|mirror)\//.test(f)) bad.push(`${f}: 箱の外にコードを置かない`);
  if (
    /\.test\.tsx?$/.test(f) &&
    !(/^src\/.*\.browser\.test\.tsx$/.test(f) || /^(core|stage|contract|checks|mirror|src\/(ui\/lib|app|data))\/.*(?<!browser)\.test\.ts$/.test(f))
  )
    bad.push(`${f}: ここのテストは動かない`);
}
if (bad.length) {
  console.error(bad.join("\n"));
  process.exit(1);
}
