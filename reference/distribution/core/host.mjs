// 対象リポジトリのVite+を、そのリポジトリのものを使って起動する。標準入力が閉じたら終わる
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url"; import path from "node:path";
const root = process.argv[2], req = createRequire(path.join(root, "package.json"));
const V = await import(pathToFileURL(req.resolve("vite")).href);
const s = await V.createServer({ root, logLevel: "warn", server: { port: 0, host: "127.0.0.1" } }); await s.listen();
console.log(JSON.stringify({ url: s.resolvedUrls.local[0], vite: V.version, by: process.versions.bun ? "bun " + process.versions.bun : "node " + process.version }));
process.stdin.resume().on("end", () => s.close().then(() => process.exit(0)));
