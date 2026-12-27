import { Replica } from "../../src/client";
declare const mygo: any; const log = (o: any) => mygo.call("Core.Log", JSON.stringify(o));
const F = "src/a.ts"; const sleep = (n: number) => new Promise(r => setTimeout(r, n));
(async () => {
  const cfg = JSON.parse(await mygo.call("Core.Cfg")); const box = new Map(JSON.parse(localStorage.outbox ?? "[]")) as any;
  let frames: Record<string, string> = {}, waits: ((m: any) => boolean)[] = [], live = 0, flood: any = null;
  let conn = 0; const ui = new Replica(m => { mygo.call("Core.Up", conn, JSON.stringify(m)); }, box, () => frames, () => performance.now());
  const got = (s: string) => { const m = JSON.parse(s); if (m.t === "live") { live++; flood?.(m); } else ui.recv(m); waits = waits.filter(w => !w(m)); };
  const until = (f: (m: any) => boolean) => new Promise<void>(r => { if (f(null)) return r(); waits.push(m => f(m) ? (r(), true) : false); });
  const open = async () => { for (;;) { const ch = mygo.channel((s: string) => { if (s.startsWith("#")) { conn = +s.slice(1); ui.beat(); } else got(s); }); await mygo.call("Core.Open", ch).catch(() => {}); await sleep(20); } };
  open(); setInterval(() => ui.beat(), 1000);
  const fr = document.createElement("iframe"); fr.src = `http://127.0.0.1:${cfg.vport}/`; document.body.append(fr);
  addEventListener("message", e => { if (e.source !== fr.contentWindow || e.origin !== `http://127.0.0.1:${cfg.vport}` || e.data?.t !== "ev") return; frames = Object.fromEntries(Object.entries(e.data.ev).filter(([k, v]) => typeof v === "string").map(([k, v]) => [k, v as string])); ui.beat(); });
  const st = (a: number[]) => { a.sort((x, y) => x - y); const p = (q: number) => +a[Math.floor((a.length - 1) * q)]!.toFixed(1); return { n: a.length, p50: p(.5), p95: p(.95), max: p(1) }; };
  await until(() => ui.v > 0); await sleep(1500);
  let a: number[] = []; for (let i = 0; i < 300; i++) { const t = performance.now(); ui.beat(); await until(m => m?.t === "rows"); a.push(performance.now() - t); } log({ 往復ms: st(a) });
  { const n = 20000; let c = 0, inorder = true; const t = performance.now(); const p = new Promise<void>(r => flood = (m: any) => { if (m.id !== "flood") return; if (+m.text.split(":")[0] !== c) inorder = false; if (++c === n) r(); }); mygo.call("Core.Up", conn, "!flood" + n); await p; log({ 途中経過: n, ms: +(performance.now() - t).toFixed(0), inorder }); flood = null; }
  let id = 0; const ask = () => { const x = "p" + ++id + Date.now().toString(36); ui.do({ t: "start", id: x, file: F, files: [F] }); return x; };
  a = []; let b: number[] = [];
  for (let i = 0; i < 20; i++) { const t = performance.now(); const x = ask(); await until(() => ui.say(x) !== "送っています"); a.push(performance.now() - t); await until(() => ui.say(x).startsWith("直し")); const t2 = performance.now(); await until(() => ui.say(x) === "直して、画面に映りました"); b.push(performance.now() - t2); }
  log({ 受け付けms: st(a) }); log({ 書いてから映ったms: st(b) });
  const word = document.createElement("p"); document.body.append(word);
  (window as any).watch = async (tag: string) => { const x = ask(); await until(() => ui.say(x) === "考え中"); await sleep(60); const t = performance.now(); await mygo.call("Core.Stop", x, tag); const t1 = performance.now(); await until(() => /元に戻しました/.test(ui.say(x))); return [t1 - t, performance.now() - t]; };
  for (const tag of ["普通", "固まる", "落ちる"]) { const r: number[][] = []; for (let i = 0; i < 8; i++) r.push(await (window as any).watch(tag)); log({ 止める: tag, 外枠の確認ms: st(r.map(x => x[0]!)), 画面の言葉ms: st(r.map(x => x[1]!)) }); await sleep(300); }
  log({ 枠の中のmygo: frames.forged, 偽の頼みは入ったか: ui.rows.has("run:forged"), 最後: ui.v, 送信箱: box.size }); mygo.call("Core.Log", "END");
})().catch(e => mygo.call("Core.Log", "ERR " + e.stack));
