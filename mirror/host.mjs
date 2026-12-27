// 映すアプリの Vite+ を、外から起こす小さなプログラム（3番、15番）。相手のリポジトリの Node で動く。
// 相手のファイルは1つも変えない。設定は相手の物をそのまま読み、ここで足す物は外から差す。
// 使い方: node mirror/host.mjs 相手の場所 控えの場所
// 起きたら {"t":"up","url":…,"port":…} を1行だけ出す。入力（stdin）が閉じたら止まる（親が落ちたら、残らない）。
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const say = (m) => process.stdout.write(JSON.stringify(m) + "\n");
const fail = (why) => {
  say({ t: "failed", why });
  process.exit(1);
};

/** 相手が入れている Vite+ を探す。Onecoatの物ではなく、相手の物を使う */
function findVitePlus(from) {
  for (let d = from; ; d = path.dirname(d)) {
    const p = path.join(d, "node_modules", "vite-plus", "package.json");
    if (fs.existsSync(p)) {
      const pkg = JSON.parse(fs.readFileSync(p, "utf8"));
      const entry = pkg.exports?.["."]?.import ?? pkg.module ?? pkg.main;
      return { version: pkg.version, entry: path.join(path.dirname(fs.realpathSync(p)), entry) };
    }
    if (path.dirname(d) === d) return null;
  }
}

/** 秘密の名前を知らない相手には、何も返さない。エディターを開く命令は、知っていても止める（15番） */
function guard(secret) {
  const knows = (q) => (q.url ?? "").startsWith(`/${secret}/`);
  return {
    name: "onecoat-guard",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use((q, r, next) => {
        r.setHeader("referrer-policy", "same-origin");
        const p = (q.url ?? "").split("?")[0];
        if (!knows(q) || /__open-in-editor|__inspect/.test(p)) {
          r.statusCode = 403;
          r.end("no");
          return;
        }
        next();
      });
      // 知らない相手のつなぎ（直した知らせの道）は、Viteに渡す前に切る
      server.httpServer?.prependListener("upgrade", (q, socket) => {
        if (!knows(q)) socket.destroy();
      });
    },
  };
}

const [rootArg, cacheArg] = process.argv.slice(2);
if (!rootArg || !cacheArg) fail("相手の場所と、控えの場所が要る");
const root = fs.realpathSync(rootArg);
const cacheDir = path.resolve(cacheArg);
if (!path.relative(root, cacheDir).startsWith("..")) fail("控えは、相手のリポジトリの外に置く");
const found = findVitePlus(root);
if (!found) fail("相手のリポジトリに Vite+ が入っていない");

const { createServer } = await import(pathToFileURL(found.entry).href);
const secret = randomBytes(18).toString("base64url");
// 設定が process.cwd() を使っていても、相手の場所を指すようにする
process.chdir(root);
const server = await createServer({
  root,
  base: `/${secret}/`,
  cacheDir,
  clearScreen: false,
  logLevel: "warn",
  plugins: [guard(secret)],
  server: { host: "127.0.0.1", port: 0, cors: false, open: false },
}).catch((e) => fail(`Vite+ を起こせない: ${e?.message ?? e}`));
await server.listen();
const { port } = server.httpServer.address();
say({ t: "up", url: `http://127.0.0.1:${port}/${secret}/`, port, vitePlus: found.version });

process.stdin.resume();
process.stdin.on("end", () => {
  server.close().finally(() => process.exit(0));
});
