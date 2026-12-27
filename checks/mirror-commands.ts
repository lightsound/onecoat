// 画面のテスト（ブラウザの中で動く）から呼ぶ、機械の側の命令。映すアプリを本当に起こし、ファイルを本当に直す。
// 確かめ用アプリ（mirror/fixture）の写しを使う。元は触らない。
import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
export type MirrorUp = { port: number; secret: string };
type Live = MirrorUp & { child: ChildProcess; dir: string; file: string; first: string };
const state: { live: Promise<Live> | null } = { live: null };

function start(): Promise<Live> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "onecoat-page-"));
  const app = path.join(dir, "app");
  fs.cpSync(path.join(root, "mirror", "fixture"), app, { recursive: true });
  fs.symlinkSync(path.join(root, "node_modules"), path.join(app, "node_modules"));
  const file = path.join(app, "src", "main.tsx");
  const child = spawn("node", [path.join(root, "mirror", "host.mjs"), app, path.join(dir, "cache")], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, MIRROR_TALK: "1" },
  });
  // 起こす役の「変わった」「知らせ」の行を、テストの記録に出す（遅い機械で、直したのに画面が変わらないときに、どこで止まったかを見るため）
  child.stderr?.setEncoding("utf8");
  child.stderr?.on("data", (d: string) => {
    for (const l of d.split("\n"))
      if (l.startsWith("[mirror] 変わった") || l.startsWith("[mirror] 知らせ") || l.startsWith("[mirror] 聞き逃した")) console.error(l);
  });
  // テストの親が終わったら、起こした物も片づける（入力が閉じると、起こす役は自分で止まる）
  process.once("exit", () => {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return new Promise((done, fail) => {
    let text = "";
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (d: string) => {
      text += d;
      const line = text.split("\n").find((l) => l.startsWith('{"t":') && text.includes(`${l}\n`));
      if (!line) return;
      const said = JSON.parse(line) as { t: string; port: number; secret: string; why?: string };
      if (said.t === "up") done({ port: said.port, secret: said.secret, child, dir, file, first: fs.readFileSync(file, "utf8") });
      else fail(new Error(`映すアプリを起こせない: ${said.why ?? line}`));
    });
    child.once("exit", (code) => fail(new Error(`映すアプリを起こす役が止まった（${code}）`)));
    // 起こした物が残っていても、テストの親は終われるようにする（親が終わると入力が閉じ、起こす役は自分で止まる）
    child.unref();
    for (const pipe of [child.stdin, child.stdout, child.stderr]) (pipe as unknown as { unref?: () => void } | null)?.unref?.();
  });
}

/** 起こす役が今出している main.tsx に、その言葉が入っているか */
function serves(live: Live, word: string): Promise<boolean> {
  return new Promise((done) => {
    const q = http.get({ host: "127.0.0.1", port: live.port, path: "/src/main.tsx", headers: { host: `f0-${live.secret}.localhost:${live.port}` } }, (r) => {
      let text = "";
      r.setEncoding("utf8");
      r.on("data", (d: string) => (text += d));
      r.on("end", () => done(text.includes(`"${word}"`)));
    });
    q.on("error", () => done(false));
  });
}

/** 映すアプリを起こす（もう起きていれば、同じ物を使う）。直してあったファイルは、元に戻す */
export async function mirrorUp(): Promise<MirrorUp> {
  state.live ??= start();
  const live = await state.live;
  if (fs.readFileSync(live.file, "utf8") !== live.first) {
    console.error("[mirror-commands] 元に戻した");
    fs.writeFileSync(live.file, live.first);
    // 起こす役が元のコードを出すようになるまで待つ。待たずに次の画面を開くと、古いコードを受け取った枠が、
    // 「変わった」の知らせを聞き逃して古いままになることがある（GitHubが貸すMacで、3枚のうち2枚がそうなった）
    for (let i = 0; i < 100 && !(await serves(live, "fixture-alive")); i++) await new Promise((r) => setTimeout(r, 100));
  }
  return { port: live.port, secret: live.secret };
}

/** 映しているアプリのファイルを1か所直して保存する（知らせの言葉を fixture-alive から fixture-edited へ） */
export async function mirrorEdit(): Promise<boolean> {
  if (!state.live) return false;
  const live = await state.live;
  const code = fs.readFileSync(live.file, "utf8");
  if (!code.includes("fixture-alive")) return false;
  fs.writeFileSync(live.file, code.replace("fixture-alive", "fixture-edited"));
  console.error("[mirror-commands] 直して保存した");
  return true;
}
