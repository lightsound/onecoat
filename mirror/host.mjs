// 映すアプリの Vite+ を、外から起こす小さなプログラム（3番、15番）。相手のリポジトリの Node で動く。
// 相手のファイルは1つも変えない。設定は相手の物をそのまま読み、ここで足す物は外から差す。
// 使い方: node mirror/host.mjs 相手の場所 控えの場所
// 起きたら {"t":"up","port":…,"secret":…} を1行で出す。枠の住所は http://枠の名前-秘密の名前.localhost:番号/ 。
// 枠ごとに名前を変えるのは、同じ住所の画面どうしは、1枚が固まると一緒に固まるから（Macで試した。docs/unverified.md の M-1）。
//相手の設定が先に何か書き出すことがあるので、読む側は t の付いた行だけを拾う。
// 入力（stdin）が閉じたら止まる（親が落ちたら、残らない）。
// 相手の .env のファイルと、親から来た VITE_ の値は渡さない（本番の値が画面に入らないように。10番）。
import { evidence } from "./evidence.mjs";
import { marks } from "./marks.mjs";
import { look } from "./look.mjs";
import { point } from "./point.mjs";
import { reopen } from "./reopen.mjs";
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
    transformIndexHtml() {
      return [{ tag: "script", children: HOT_SHIM, injectTo: "head-prepend" }];
    },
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
      relayHot(server);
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

// 「変わった」の知らせを、Viteのいつもの道（WebSocket）のほかに、読むだけの道（EventSource）でも枠へ送る。
// Macの窓でサイト分離を入れると、枠の中からWebSocketが開かない（2026-12-27、GitHubが貸すMac。docs/unverified.md の M-9）。
// 口は増やさない。同じ番号の、同じ守りの内側に道を1つ足すだけ。
const HOT = "/__onecoat/hot";

function relayHot(server) {
  const ears = new Set();
  // 最後に「変わった」と知らせた時刻
  let changed = 0;
  server.middlewares.use((q, r, next) => {
    const [where, ask = ""] = (q.url ?? "").split("?");
    if (where !== HOT) return next();
    r.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    r.write(`data: ${JSON.stringify({ type: "connected" })}\n\n`);
    // 枠が開き始めてから、この道がつながるまでの間に「変わった」と知らせていたら、その枠は聞き逃している。
    // 古いコードのまま残らないように、その枠にだけ「開き直して」と言う（開き直した枠は、開き始めが新しくなるので、くり返さない）
    const since = Number(new URLSearchParams(ask).get("since"));
    if (since > 0 && changed >= since) {
      talk("聞き逃した枠に、開き直しを頼む");
      r.write(`data: ${JSON.stringify({ type: "full-reload", path: "*" })}\n\n`);
    }
    ears.add(r);
    const who = String(q.headers.host).split("-")[0];
    talk(`道がつながった: ${who} 聞いている枠 ${ears.size}`);
    q.on("close", () => {
      ears.delete(r);
      talk(`道が切れた: ${who} 聞いている枠 ${ears.size}`);
    });
  });
  const also = (hot) => {
    if (!hot || hot.onecoat) return;
    const send = hot.send.bind(hot);
    hot.onecoat = true;
    hot.send = (...a) => {
      const said = JSON.stringify(typeof a[0] === "string" ? { type: "custom", event: a[0], data: a[1] } : a[0]);
      talk(`知らせ: ${typeof a[0] === "string" ? "custom" : a[0]?.type} 聞いている枠 ${ears.size}`);
      if (a[0]?.type === "update" || a[0]?.type === "full-reload") changed = Date.now();
      for (const r of ears) r.write(`data: ${said}\n\n`);
      return send(...a);
    };
  };
  also(server.ws);
  also(server.environments?.client?.hot);
}

/** 枠の画面の先頭に入れる小さなコード。Viteの知らせの道だけを、読むだけの道に差し替える（アプリ自身のWebSocketは触らない） */
const HOT_SHIM = `(()=>{const N=window.WebSocket;class S extends EventTarget{constructor(){super();this.OPEN=1;this.readyState=0;this.es=new EventSource(${JSON.stringify(HOT)}+"?since="+Math.floor(performance.timeOrigin));this.es.onopen=()=>{this.readyState=1;this.dispatchEvent(new Event("open"))};this.es.onmessage=(e)=>{window.dispatchEvent(new CustomEvent("onecoat:hot",{detail:e.data}));this.dispatchEvent(new MessageEvent("message",{data:e.data}))}}send(){}close(){this.es.close();this.readyState=3;this.dispatchEvent(new Event("close"))}}window.WebSocket=new Proxy(N,{construct:(t,a)=>a[1]==="vite-hmr"?new S():new t(...a)})})();`;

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
  // 指紋は、印を足す前の、ファイルそのままの中身から取る（先に並べた物が先に動く）
  plugins: [guard(secret), ...evidence(root), marks(root), point(), look(), reopen()],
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
