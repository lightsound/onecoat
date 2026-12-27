import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diskFiles, tmpPlace } from "./disk";
import { afterCrash, swap } from "./gate";
const place = () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-disk-"));
  const root = join(dir, "repo");
  mkdirSync(join(root, "src"), { recursive: true });
  return { root, tmp: join(dir, "tmp"), files: diskFiles(root, join(dir, "tmp")), done: () => rmSync(dir, { recursive: true, force: true }) };
};
test("本物のディスクで、中身を入れ替える、新しく作る、消す", () => {
  const p = place();
  writeFileSync(join(p.root, "src/a.tsx"), "old");
  expect(swap(p.files, "src/a.tsx", "old", "new", "run1~a")).toBe("ok");
  expect(readFileSync(join(p.root, "src/a.tsx"), "utf8")).toBe("new");
  expect(p.files.readTmp("run1~a")).toBe("old");
  expect(swap(p.files, "src/deep/b.tsx", null, "made", "run1~b")).toBe("ok");
  expect(readFileSync(join(p.root, "src/deep/b.tsx"), "utf8")).toBe("made");
  expect(swap(p.files, "src/a.tsx", "new", null, "run1~c")).toBe("ok");
  expect(existsSync(join(p.root, "src/a.tsx"))).toBe(false);
  expect(p.files.readTmp("run1~c")).toBe("new");
  p.done();
});
test("本物のディスクで、人が先に保存していたら触らない。一時ファイルは相手のリポジトリの中に作らない", () => {
  const p = place();
  writeFileSync(join(p.root, "src/a.tsx"), "human");
  expect(swap(p.files, "src/a.tsx", "old", "new", "run1~a")).toBe("no");
  expect(readFileSync(join(p.root, "src/a.tsx"), "utf8")).toBe("human");
  writeFileSync(join(p.root, "src/a.tsx"), "old");
  expect(swap(p.files, "src/a.tsx", "old", "日本語の中身", "run2~src/a.tsx~a")).toBe("ok");
  expect(readdirSync(join(p.root, "src"))).toEqual(["a.tsx"]);
  expect(readdirSync(p.root)).toEqual(["src"]);
  expect(afterCrash(p.files, "src/a.tsx", "old", "日本語の中身", "run2~src/a.tsx~a")).toEqual({ is: "entered" });
  p.done();
});
test("リポジトリの外を指す道と、リポジトリの中の一時置き場は断る", () => {
  const p = place();
  expect(() => p.files.read("../outside.txt")).toThrow("リポジトリの外は書かない");
  expect(() => diskFiles(p.root, join(p.root, "tmp"))).toThrow("相手のリポジトリの外に置く");
  p.done();
});
test("一時ファイルの置き場: 同じディスクなら自分の置き場、別のディスクならリポジトリの隣の隠しフォルダー", () => {
  const dir = mkdtempSync(join(tmpdir(), "onecoat-place-"));
  mkdirSync(join(dir, "repo"));
  expect(tmpPlace(join(dir, "own"), join(dir, "repo"))).toBe(join(dir, "own"));
  // Linuxでは /dev/shm が別のディスク。無い環境（Mac）では、この半分は見ない
  if (existsSync("/dev/shm")) {
    const other = mkdtempSync("/dev/shm/onecoat-place-");
    mkdirSync(join(other, "repo"));
    expect(tmpPlace(join(dir, "own"), join(other, "repo"))).toBe(join(other, ".onecoat-tmp"));
    rmSync(other, { recursive: true, force: true });
  }
  rmSync(dir, { recursive: true, force: true });
});
