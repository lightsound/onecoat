import { afterAll, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const here = import.meta.dirname;
const target = path.join(here, "fixture");
const cache = fs.mkdtempSync(path.join(os.tmpdir(), "onecoat-mirror-"));
const list = (dir: string): string[] =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => `${path.join(e.parentPath, e.name)} ${fs.statSync(path.join(e.parentPath, e.name)).mtimeMs}`)
    .sort();
const before = list(target);
const child = Bun.spawn(["node", path.join(here, "host.mjs"), target, cache], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
const firstLine = async () => {
  const reader = child.stdout.getReader();
  let text = "";
  while (!text.includes("\n")) {
    const { value, done } = await reader.read();
    if (done) break;
    text += new TextDecoder().decode(value);
  }
  reader.releaseLock();
  return JSON.parse(text.split("\n")[0] ?? "{}") as { t: string; url: string; port: number; why?: string };
};
const up = await firstLine();
afterAll(() => {
  fs.rmSync(cache, { recursive: true, force: true });
});
test("相手のVite+を外から起こし、秘密の名前の入った住所で画面を返す", async () => {
  expect(up.t).toBe("up");
  expect(up.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[\w-]{24}\/$/);
  const page = await fetch(up.url);
  expect(page.status).toBe(200);
  expect(await page.text()).toContain('<div id="app">');
  const code = await fetch(`${up.url}src/main.tsx`);
  expect(code.status).toBe(200);
  expect(await code.text()).toContain("fixture");
});
test("秘密の名前を知らない相手には、何も返さない", async () => {
  for (const p of ["", "src/main.tsx", "@vite/client", "wrong-name/"]) {
    const r = await fetch(`http://127.0.0.1:${up.port}/${p}`);
    expect(r.status).toBe(403);
  }
});
test("エディターを開く命令は、秘密の名前を知っていても止める", async () => {
  const r = await fetch(`${up.url}__open-in-editor?file=src/main.tsx`);
  expect(r.status).toBe(403);
});
test("相手のリポジトリのファイルを、1つも変えない、足さない", () => {
  expect(list(target)).toEqual(before);
});
test("入力が閉じたら止まる（親が落ちても残らない）", async () => {
  child.stdin.end();
  expect(await child.exited).toBe(0);
});
