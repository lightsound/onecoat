// 映すアプリの Vite+ を、外から起こす小さなプログラム（3番、15番）。相手のリポジトリの Node で動く。
// 相手のファイルは1つも変えない。設定は相手の物をそのまま読み、ここで足す物は外から差す。
// 使い方: node mirror/host.mjs 相手の場所 控えの場所
// 起きたら {"t":"up","port":…,"secret":…} を1行で出す。枠の住所は http://枠の名前-秘密の名前.localhost:番号/ 。
// 枠ごとに名前を変えるのは、同じ住所の画面どうしは、1枚が固まると一緒に固まるから（Macで試した。docs/unverified.md の M-1）。
//相手の設定が先に何か書き出すことがあるので、読む側は t の付いた行だけを拾う。
// 入力（stdin）が閉じたら止まる（親が落ちたら、残らない）。
// 相手の .env のファイルと、親から来た VITE_ の値は渡さない（本番の値が画面に入らないように。10番）。
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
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
  // 住所の名前が「枠の名前-秘密の名前.localhost」の相手だけを通す
  const mine = new RegExp(`^[a-z0-9]{1,20}-${secret}\\.localhost(:\\d+)?$`);
  const knows = (q) => mine.test(q.headers.host ?? "");
  return {
    name: "onecoat-guard",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use((q, r, next) => {
        r.setHeader("referrer-policy", "same-origin");
        if (!knows(q) || isEditorCommand(q.url ?? "")) {
          r.statusCode = 403;
          r.end("no");
          return;
        }
        next();
      });
      // 知らない相手のつなぎ（直した知らせの道）は、Viteに渡す前に切る
      server.httpServer?.prependListener("upgrade", (q, socket) => {
        const ok = knows(q);
        talk(`つなぎ: 名前 ${String(q.headers.host).split("-")[0]} 通す ${ok} 出どころ ${q.headers.origin ? "あり" : "なし"} 合言葉 ${String(q.url).includes("token=")}`);
        if (!ok) socket.destroy();
      });
      server.watcher.on("change", (f) => talk(`変わった: ${path.basename(f)} つないでいる相手 ${server.ws.clients.size}`));
    },
  };
}

/** 調べるときだけ（MIRROR_TALK=1）、つなぎと変化を1行ずつ出す。秘密の名前は出さない */
function talk(line) {
  if (process.env.MIRROR_TALK === "1") console.error("[mirror] " + line);
}

/** 大文字や、%で書き換えた形でも見逃さない */
function isEditorCommand(url) {
  const plain = url.split("?")[0].replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
  return /__open-in-editor|__inspect/i.test(plain);
}

/** まだ無い場所でも、いちばん近い今ある親まで戻って、本当の場所（リンクをたどった先）を出す */
function realPlace(p) {
  let rest = "";
  for (let d = path.resolve(p); ; d = path.dirname(d)) {
    if (fs.existsSync(d)) return path.join(fs.realpathSync(d), rest);
    if (path.dirname(d) === d) return path.resolve(p);
    rest = path.join(path.basename(d), rest);
  }
}
const isOutside = (dir, p) => {
  const rel = path.relative(dir, p);
  return rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
};

const [rootArg, cacheArg] = process.argv.slice(2);
if (!rootArg || !cacheArg) fail("相手の場所と、控えの場所が要る");
const root = fs.realpathSync(rootArg);
const cacheDir = realPlace(cacheArg);
if (!isOutside(root, cacheDir)) fail("控えは、相手のリポジトリの外に置く");
const found = findVitePlus(root);
if (!found) fail("相手のリポジトリに Vite+ が入っていない");

const { createServer } = await import(pathToFileURL(found.entry).href);
// 住所の名前に入れるので、小文字と数字だけ
const secret = randomBytes(16).toString("hex");
// 設定が process.cwd() を使っていても、相手の場所を指すようにする
process.chdir(root);
for (const k of Object.keys(process.env)) if (k.startsWith("VITE_")) delete process.env[k];
const server = await createServer({
  root,
  cacheDir,
  envDir: false,
  clearScreen: false,
  logLevel: "warn",
  plugins: [guard(secret)],
  server: { host: "127.0.0.1", port: 0, cors: false, open: false },
}).catch((e) => fail(`Vite+ を起こせない: ${e?.message ?? e}`));
await server.listen();
const { port } = server.httpServer.address();
// x.localhost という名前は、IPv6の自分（::1）を指すことがある（Macの窓）。同じ番号で ::1 でも待ち、そのまま 127.0.0.1 へ渡す。
// IPv6が無い機械では待てないので、そのときは IPv4 だけで続ける（理由は記録に残す）。
const six = net.createServer((from) => {
  const to = net.connect(port, "127.0.0.1");
  from.pipe(to).pipe(from);
  const drop = () => {
    from.destroy();
    to.destroy();
  };
  from.on("error", drop);
  to.on("error", drop);
});
six.on("error", (e) => console.error("::1 では待てない（IPv4だけで続ける）:", e.message));
six.listen(port, "::1");
say({ t: "up", port, secret, vitePlus: found.version });

process.stdin.resume();
process.stdin.on("end", () => {
  server.close().finally(() => process.exit(0));
});
