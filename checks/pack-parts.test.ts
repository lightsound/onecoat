// アプリに包むときの、部品の選び方と写し方
import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { copyParts, partsFor } from "./pack-parts";
/** 小さな node_modules を作る。files は「道: 中身」 */
function tree(files: Record<string, object | string>): string {
  const top = mkdtempSync(join(tmpdir(), "onecoat-pack-"));
  for (const [path, body] of Object.entries(files)) {
    const at = join(top, "node_modules", path);
    mkdirSync(dirname(at), { recursive: true });
    if (path.startsWith(".bin/")) symlinkSync(String(body), at);
    else writeFileSync(at, typeof body === "string" ? body : JSON.stringify(body));
  }
  return top;
}
// a は b と、このOSには無い部品を要る。a の中の b は @s/c を要る。d はだれも要らない
const sample = () =>
  tree({
    "a/package.json": { dependencies: { b: "2" }, optionalDependencies: { "only-other-os": "1" } },
    "a/cli.js": "",
    "a/node_modules/b/package.json": { dependencies: { "@s/c": "1" } },
    "b/package.json": {},
    "@s/c/package.json": {},
    "d/package.json": {},
    ".bin/a": "../a/cli.js",
    ".bin/d": "../d/cli.js",
  });
test("挙げた部品と、その先で要る部品だけを選ぶ。近くに入っている版を先に見る", () => {
  expect(partsFor(sample(), ["a"])).toEqual(["node_modules/@s/c", "node_modules/a", "node_modules/a/node_modules/b"]);
});
test("挙げた部品が入っていなければ、止まる", () => {
  expect(() => partsFor(sample(), ["nothing"])).toThrow("部品が入っていない: nothing");
});
test("選んだ部品だけを写し、命令への道は _bin に置く", () => {
  const to = mkdtempSync(join(tmpdir(), "onecoat-pack-to-"));
  expect(copyParts(sample(), to, ["a"])).toBe(2);
  const at = join(to, "node_modules");
  expect(readdirSync(at).sort()).toEqual(["@s", "_bin", "a"]);
  expect(existsSync(join(at, "a", "node_modules", "b", "package.json"))).toBe(true);
  expect(readdirSync(join(at, "_bin"))).toEqual(["a"]);
  expect(readlinkSync(join(at, "_bin", "a"))).toBe("../a/cli.js");
});
test("使う側が一緒に入れておく約束の部品（peerDependencies）も選ぶ。入っていない物は飛ばす", () => {
  const top = tree({
    "ui/package.json": { peerDependencies: { core: "1", "not-installed": "1" } },
    "core/package.json": {},
  });
  expect(partsFor(top, ["ui"])).toEqual(["node_modules/core", "node_modules/ui"]);
});
