import { afterAll, expect, test } from "bun:test";
import { createHash } from "node:crypto";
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
type Said = { t: string; port: number; secret: string; why?: string };
/** 枠の住所の名前を付けて取りに行く（このテストの機械は x.localhost を引けないことがあるので、127.0.0.1 に名前を添える） */
const get = (said: Said, frame: string, p: string, host = `${frame}-${said.secret}.localhost:${said.port}`) =>
  fetch(`http://127.0.0.1:${said.port}/${p}`, { headers: { host } });
const host = path.join(here, "host.mjs");
const env = { ...process.env, VITE_FROM_PARENT: "value-from-parent" };
const child = Bun.spawn(["node", host, target, cache], { stdin: "pipe", stdout: "pipe", stderr: "inherit", env });
/** t の付いた最初の行を拾う。相手の設定が先に書き出した行は読み飛ばす */
const firstSaid = async (out: ReadableStream<Uint8Array>): Promise<Said> => {
  const lines = (await new Response(out).text()).split("\n");
  for (const l of lines) if (l.startsWith('{"t":')) return JSON.parse(l) as Said;
  return { t: "none", port: 0, secret: "" };
};
const firstLine = async (): Promise<Said> => {
  const reader = child.stdout.getReader();
  let text = "";
  for (;;) {
    const hit = text.split("\n").find((l) => l.startsWith('{"t":') && text.includes(`${l}\n`));
    if (hit) {
      reader.releaseLock();
      return JSON.parse(hit) as Said;
    }
    const { value, done } = await reader.read();
    if (done) return { t: "none", port: 0, secret: "" };
    text += new TextDecoder().decode(value);
  }
};
const up = await firstLine();
afterAll(() => {
  fs.rmSync(cache, { recursive: true, force: true });
});
test("相手のVite+を外から起こし、枠の名前と秘密の名前の入った住所で画面を返す", async () => {
  expect(up.t).toBe("up");
  expect(up.secret).toMatch(/^[0-9a-f]{32}$/);
  for (const frame of ["a", "b", "screen12"]) {
    const page = await get(up, frame, "");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('<div id="app">');
  }
  const code = await get(up, "a", "src/main.tsx");
  expect(code.status).toBe(200);
  expect(await code.text()).toContain("fixture");
});
test("枠が名乗る指紋は、相手のファイルの中身から作った物と同じ（映った、と言うための証拠）", async () => {
  const print = (file: string) =>
    createHash("sha1")
      .update(fs.readFileSync(path.join(target, file), "utf8"))
      .digest("hex")
      .slice(0, 16);
  // 画面の先頭に、指紋を集めて親へ送るコードが入る
  expect(await (await get(up, "a", "")).text()).toContain("globalThis.__ev=");
  // コードは、自分の指紋を名乗る
  const code = await (await get(up, "a", "src/main.tsx")).text();
  expect(code).toContain(`globalThis.__ev?.("src/main.tsx","${print("src/main.tsx")}"`);
  // 同じコードに、押した所から行を探す印も入る（確かめ用アプリの <p> がある行と文字目）
  const rows = fs.readFileSync(path.join(target, "src/main.tsx"), "utf8").split("\n");
  const row = rows.findIndex((l) => l.includes("<p>"));
  expect(code).toContain(`data-onecoat-src=src/main.tsx:${row + 1}:${(rows[row] ?? "").indexOf("<p>") + 1}`);
  // CSSは、自分と、材料（@import した物）の指紋を名乗る
  const css = await (await get(up, "a", "src/style.css?import")).text();
  expect(css).toContain(`globalThis.__ev?.("src/style.css","${print("src/style.css")}",{"src/base.css":"${print("src/base.css")}"}`);
});
test("IPv6の自分（::1）から来ても、同じ画面を返す（Macの窓は x.localhost を ::1 で引くことがある）", async () => {
  const host = `a-${up.secret}.localhost:${up.port}`;
  const viaSix = await fetch(`http://[::1]:${up.port}/`, { headers: { host } }).then(
    async (r) => `${r.status} ${(await r.text()).includes('<div id="app">')}`,
    (why: unknown) => `つながらない ${String(why)}`,
  );
  // IPv6の無い機械（一部の確かめ用の機械）では、つながらないのが正しい
  const hasSix = Object.values(os.networkInterfaces()).some((list) => list?.some((a) => a.address === "::1"));
  expect(viaSix).toBe(hasSix ? "200 true" : viaSix);
  if (hasSix) expect((await fetch(`http://[::1]:${up.port}/`)).status).toBe(403);
});
test("秘密の名前を知らない相手には、何も返さない", async () => {
  const wrong = "0".repeat(32);
  const hosts = [
    `127.0.0.1:${up.port}`,
    `localhost:${up.port}`,
    `a-${wrong}.localhost:${up.port}`,
    `${up.secret}.localhost:${up.port}`,
    `a-${up.secret}.localhost.example.com`,
    `a.b-${up.secret}.localhost:${up.port}`,
  ];
  for (const host of hosts) for (const p of ["", "src/main.tsx", "@vite/client"]) expect((await get(up, "a", p, host)).status).toBe(403);
});
test("エディターを開く命令は、秘密の名前を知っていても止める", async () => {
  for (const name of ["__open-in-editor", "__OPEN-IN-EDITOR", "__open-in-%65ditor", "__Inspect/", "__open%2Din%2Deditor"]) {
    const r = await get(up, "a", `${name}?file=src/main.tsx`);
    expect(r.status).toBe(403);
  }
});
test("相手の .env のファイルと、親から来た VITE_ の値を、画面に渡さない", async () => {
  // 手元の設定ファイルを持つアプリを、一時の場所に作る（部品はOnecoatの物を借りる）
  const app = path.join(cache, "app-with-env");
  fs.cpSync(target, app, { recursive: true });
  fs.symlinkSync(path.join(here, "..", "node_modules"), path.join(app, "node_modules"));
  fs.writeFileSync(path.join(app, ".env.local"), "VITE_FIXTURE_VALUE=value-from-env-file\n");
  const p = Bun.spawn(["node", host, app, path.join(cache, "app-cache")], { stdin: "pipe", stdout: "pipe", stderr: "ignore", env });
  const reader = p.stdout.getReader();
  let text = "";
  while (!text.includes('"t":')) {
    const { value, done } = await reader.read();
    if (done) break;
    text += new TextDecoder().decode(value);
  }
  const said = JSON.parse(text.split("\n").find((l) => l.startsWith('{"t":')) ?? "{}") as Said;
  expect(said.t).toBe("up");
  const code = await (await get(said, "a", "src/main.tsx")).text();
  // 続けて同じアプリで: ファイルを直して保存すると、枠へ「変わった」の知らせが届く（直したらすぐ変わる、の土台）
  const client = await (await get(said, "a", "@vite/client")).text();
  const token = /wsToken\s*=\s*"([^"]+)"/.exec(client)?.[1] ?? "";
  const origin = `http://a-${said.secret}.localhost:${said.port}`;
  const heard: string[] = [];
  const listen = (hostName: string) =>
    new Promise<string>((done) => {
      const ws = new WebSocket(`ws://127.0.0.1:${said.port}/?token=${token}`, { protocols: ["vite-hmr"], headers: { host: hostName, origin } } as never);
      const end = (what: string) => {
        ws.close();
        done(what);
      };
      ws.addEventListener("message", (e) => {
        const type = (JSON.parse(String(e.data)) as { type: string }).type;
        heard.push(type);
        if (type === "connected") fs.appendFileSync(path.join(app, "src", "main.tsx"), "\n// edited\n");
        if (type === "update" || type === "full-reload") end("told");
      });
      ws.addEventListener("close", () => done("closed"));
      ws.addEventListener("error", () => done("refused"));
      setTimeout(() => end("silent"), 15_000);
    });
  // 同じ知らせが、読むだけの道（EventSource）でも届く。Macの窓の枠は、こちらで受け取る
  const quiet = new AbortController();
  const stream = await fetch(`http://127.0.0.1:${said.port}/__onecoat/hot`, {
    headers: { host: `b-${said.secret}.localhost:${said.port}` },
    signal: quiet.signal,
  });
  const readHot = async (): Promise<string> => {
    const r = stream.body?.getReader();
    let got = "";
    while (r && !/"type":"(update|full-reload)"/.test(got)) {
      const { value, done } = await r.read();
      if (done) break;
      got += new TextDecoder().decode(value);
    }
    return got;
  };
  const hot = Promise.race([readHot(), new Promise<string>((done) => setTimeout(() => done("silent"), 15_000))]);
  const page = await (await get(said, "b", "")).text();
  const closed = await get(said, "b", "__onecoat/hot", `127.0.0.1:${said.port}`);
  const told = await listen(`a-${said.secret}.localhost:${said.port}`);
  // 秘密の名前を知らない相手には、知らせの道も開けない
  const stranger = await listen(`127.0.0.1:${said.port}`);
  const hotSaid = await hot;
  quiet.abort();
  p.stdin.end();
  expect(hotSaid).toContain('"type":"connected"');
  expect(hotSaid).toMatch(/"type":"(update|full-reload)"/);
  expect(page).toContain("/__onecoat/hot");
  expect(closed.status).toBe(403);
  expect(`${told} ${heard.join(",")}`).toMatch(/^told connected,.*(update|full-reload)/);
  expect(stranger).not.toBe("told");
  expect(code).toContain("import.meta.env");
  expect(code).not.toContain("value-from-env-file");
  expect(code).not.toContain("value-from-parent");
}, 60_000);
test("控えの場所が相手のリポジトリの中なら、起こさない（まぎらわしい名前や、リンク越しでも）", async () => {
  const link = path.join(cache, "link-into-target");
  fs.symlinkSync(target, link);
  for (const bad of [path.join(target, "cache"), path.join(target, "..cache"), path.join(link, "cache")]) {
    const p = Bun.spawn(["node", host, target, bad], { stdin: "ignore", stdout: "pipe", stderr: "ignore" });
    expect((await firstSaid(p.stdout)).t).toBe("failed");
    expect(await p.exited).toBe(1);
  }
});
test("相手のリポジトリのファイルを、1つも変えない、足さない", () => {
  expect(list(target)).toEqual(before);
});
test("入力が閉じたら止まる（親が落ちても残らない）", async () => {
  child.stdin.end();
  expect(await child.exited).toBe(0);
});
