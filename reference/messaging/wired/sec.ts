import { WebSocket } from "ws"; import { writeFileSync, readFileSync, rmSync, existsSync, cpSync, symlinkSync, mkdirSync } from "node:fs";
const R = "/tmp/w/rev/f/sec-repo"; const sleep = (n: number) => Bun.sleep(n);
for (const [label, env] of [["何もしない", { OPEN: "1" }], ["道が秘密", { GUARD: "path", PUB: "1" }], ["名前が秘密", { GUARD: "host" }]] as const) {
  rmSync(R, { recursive: true, force: true }); cpSync("/tmp/w/rev/f/repo", R, { recursive: true, filter: s => !s.includes("node_modules") }); symlinkSync("/tmp/w/deps/node_modules", R + "/node_modules"); rmSync("/tmp/w/rev/f/opened.log", { force: true });
  const v = Bun.spawn(["bun", "vite/run.ts"], { cwd: "/tmp/w/rev/f", stdin: "pipe", stdout: "pipe", stderr: Bun.file("/tmp/w/rev/f/out/sec.err"), env: { ...process.env, ...env, REPO: R, VCACHE: "/tmp/w/rev/f/sec-vc", LAUNCH_EDITOR: "/tmp/w/rev/f/ed.sh" } });
  v.stdin.write("{}\n"); v.stdin.flush(); const rd = v.stdout.getReader(); const u = JSON.parse(new TextDecoder().decode((await rd.read()).value)); const url = new URL(u.url), L = `127.0.0.1:${u.port}`, host = url.host;
  const get = async (path: string, h: any = {}) => { const { request } = await import("node:http"); return new Promise<string>(r => request({ host: "127.0.0.1", port: u.port, path, headers: { host: L, ...h } }, q => { let b = ""; q.on("data", d => b += d).on("end", () => r(q.statusCode + (/createSignal/.test(b) ? "コード" : /__WS|webSocketToken|wsToken/.test(b) ? "合言葉入り" : ""))); }).end()); };
  const ws = (path: string, h: any, proto = "vite-hmr") => new Promise<string>(r => { const w = new WebSocket(`ws://${L}${path}`, proto, { headers: { host: L, ...h }, handshakeTimeout: 1500 }); let got = ""; w.on("message", (m: any) => got += JSON.parse(m).type + " "); w.on("open", async () => { w.send(JSON.stringify({ type: "custom", event: "vite:invoke", data: { id: "send:1", name: "getBuiltins", data: [] } })); await sleep(100); writeFileSync(R + "/src/plain.css", `.box { border-top-width: ${Math.random()}px; }`); await sleep(500); r("つながった 受けた:" + got); w.close(); }); w.on("error", e => r("だめ")); });
  const base = url.pathname, me = { host, origin: `http://${host}` }, evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" }, tok = /const wsToken = "([^"]+)"/.exec(await (await fetch(`http://${L}${base}@vite/client`, { headers: { host } })).text())?.[1];
  console.log(label, { 別アプリがコードを読む: await get("/src/Button.tsx"), よそのページ_エディター: await get("/__open-in-editor?file=" + R + "/src/Button.tsx", evil), 正しい枠がコードを読む: await get(base + "src/Button.tsx", { host }), 枠からエディター: await get(base + "__open-in-editor?file=" + R + "/src/Button.tsx", { host }),
    文字で書いた画像: await get("/logo.svg", { host, "sec-fetch-site": "same-origin" }), 枠がfsの外: await get(base + "@fs/etc/passwd", { host }) });
  console.log("  WebSocket", { 別アプリ_名乗らない: await ws("/", {}), よそのサイト: await ws("/", evil), よそのサイト_ping: await ws("/", evil, "vite-ping"), 秘密は知るが合言葉なし_よそのサイト: await ws(base, { host, ...evil }), 正しい枠: await ws(base + "?token=" + tok, me) });
  await sleep(300); console.log("  エディターが起動:", existsSync("/tmp/w/rev/f/opened.log"));
  // 利用者が vite.config を変えてViteが中で作り直されても、門は残るか
  writeFileSync(R + "/vite.config.ts", readFileSync(R + "/vite.config.ts", "utf8") + "\n// x\n"); await sleep(2500);
  console.log("  設定を変えて作り直したあと", { 別アプリ: await get("/src/Button.tsx"), 別アプリWS: await ws("/", {}), 正しい枠: await get(base + "src/Button.tsx", { host }) });
  v.stdin.end(); await v.exited;
}
