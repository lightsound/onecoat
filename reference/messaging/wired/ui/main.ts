import "./extra"; import { Replica } from "../core/client";
declare const mygo: any; const log = (o: any) => mygo.call("Core.Log", JSON.stringify(o)); const sleep = (n: number) => new Promise(r => setTimeout(r, n));
const st = (a: number[]) => { a.sort((x, y) => x - y); const p = (q: number) => a.length ? +a[Math.floor((a.length - 1) * q)]!.toFixed(1) : null; return { n: a.length, p50: p(.5), p95: p(.95), max: p(1) }; };
(async () => {
  const cfg = JSON.parse(await mygo.call("Core.Cfg")), origin = new URL(cfg.url).origin; const box = new Map() as any;
  const evs = new Map<Window, Record<string, string>>(); let waits: ((m: any) => boolean)[] = [], conn = 0, evTick: any = () => {};
  /** 枠ぜんぶの名乗りを1つにする。1枚でも違えば「まだ」 */
  const fold = () => { const o: Record<string, string> = {}; for (const e of evs.values()) for (const f in e) o[f] = f in o && o[f] !== e[f] ? "mixed" : e[f]!; return o; };
  const ui = new Replica(m => { mygo.call("Core.Up", conn, JSON.stringify(m)); }, box, fold, () => performance.now());
  const got = (s: string) => { const m = JSON.parse(s); if (m.t !== "live") ui.recv(m); waits = waits.filter(w => !w(m)); };
  const until = (f: (m: any) => boolean, ms = 8000) => new Promise<boolean>(r => { if (f(null)) return r(true); let end = false; setTimeout(() => { if (!end) { end = true; r(false); } }, ms); waits.push(m => end || (f(m) ? (end = true, r(true), true) : false)); });
  (async () => { for (;;) { const ch = mygo.channel((s: string) => { if (s.startsWith("#")) { conn = +s.slice(1); ui.beat(); } else got(s); }); await mygo.call("Core.Open", ch).catch(() => {}); await sleep(20); } })();
  setInterval(() => ui.beat(), 1000); let bq = 0;
  addEventListener("message", e => { if (e.origin !== origin || e.data?.t !== "ev" || ![...document.querySelectorAll("iframe")].some(f => f.contentWindow === e.source)) return;
    evs.set(e.source as Window, Object.fromEntries(Object.entries(e.data.ev).filter(([, v]) => typeof v === "string")) as any); evTick(e); if (!bq) { bq = 1; setTimeout(() => { bq = 0; ui.beat(); }, 0); } });
  const add = (n: number) => { const f = document.createElement("iframe"); f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms"); f.style.cssText = "width:180px;height:180px;border:1px solid #ccc"; f.src = cfg.url + "?s=" + n; document.body.append(f); return f; };
  let id = 0; const ask = (F: string) => { const x = "p" + ++id + Date.now().toString(36); ui.do({ t: "start", id: x, file: F, files: [F] }); return x; };
  const pressed = new Map<string, (s: string) => void>(); mygo.on("press", ([i, s]: string[]) => pressed.get(i!)?.(s!));
  const ready = async (n: number) => { const t = performance.now(); while (evs.size < n && performance.now() - t < 30000) await sleep(50); return +(performance.now() - t).toFixed(0); };
  await until(() => ui.v > 0);
  // 画像の負荷
  let pics = 0, picms: number[] = [], on = false; const cv = Array.from({ length: 4 }, () => { const c = document.createElement("canvas"); c.width = 720; c.height = 480; c.style.cssText = "width:120px"; document.body.append(c); return c.getContext("2d")!; });
  const pump = async (c: CanvasRenderingContext2D, gap: number) => { while (on) { const t = performance.now(); const b = await (await fetch("shots://localhost/" + pics)).arrayBuffer(); c.putImageData(new ImageData(new Uint8ClampedArray(b), 720, 480), 0, 0); picms.push(performance.now() - t); pics++; if (gap) await sleep(gap); } };
  let raf = 0; const spin = () => { raf++; requestAnimationFrame(spin); }; spin();
  const measure = async (name: string, F = "src/Button.tsx") => {
    const t00 = performance.now(), r0 = raf, k0 = await mygo.call("Core.Kills"), p0 = pics; picms = [];
    let rt: number[] = []; for (let i = 0; i < 100; i++) { const t = performance.now(); ui.beat(); await until(m => m?.t === "rows"); rt.push(performance.now() - t); }
    const acc: number[] = [], shown: number[] = []; let lost = 0;
    for (let i = 0; i < 12; i++) { const t = performance.now(); const x = ask(F); await until(() => ui.say(x) !== "送っています"); acc.push(performance.now() - t); await until(() => ui.say(x).startsWith("直し")); const t2 = performance.now(); if (await until(() => ui.say(x) === "直して、画面に映りました")) shown.push(performance.now() - t2); else { lost++; log({ 映らない: ui.say(x), fold: fold()[F], rows: ui.rows.get("file:" + F) }); } }
    log({ 条件: name, 往復ms: st(rt), 受け付けms: st(acc), 書いてから全部の枠に映ったms: st(shown), 映らない: lost });
    for (const tag of ["普通", "落ちる", "固まる"]) { const pg: number[] = [], sh: number[] = [], wd: number[] = [];
      for (let i = 0; i < (tag === "普通" ? 15 : 5); i++) { const x = ask(F); await until(() => ui.say(x) === "考え中"); await sleep(40 + Math.random() * 80); const t = performance.now(); const p = new Promise<string>(r => pressed.set(x, r)); mygo.call("Core.Press", x, tag); if (!await until(() => /元に戻しました/.test(ui.say(x)))) log({ 戻らない: ui.say(x) }); wd.push(performance.now() - t); const [a, b] = (await p).split(" ").map(Number); pg.push(a!); sh.push(b!); await until(() => ui.lastHeard > t); }
      log({ 止める: tag, 外枠で測ったms: st(sh), 停止の窓で測ったms: st(pg), キャンバスの言葉ms: st(wd) }); }
    const s = (performance.now() - t00) / 1000; log({ 条件: name, 画面のコマ毎秒: +((raf - r0) / s).toFixed(1), 画像毎秒: +((pics - p0) / s).toFixed(1), 画像1枚ms: st(picms), 固まり扱い: await mygo.call("Core.Kills") - k0 });
  };
  if (cfg.mode === "scale") {
    add(1); log({ 枠1枚が開くまでms: await ready(1) }); await sleep(500); await measure("枠1枚");
    const t = performance.now(); for (let i = 2; i <= 24; i++) add(i); await ready(24); log({ 残り23枚が開くまでms: +(performance.now() - t).toFixed(0) }); await sleep(500);
    await measure("枠24枚"); on = true; pump(cv[0]!, 100); await measure("枠24枚＋画像 毎秒10枚まで"); on = false; await sleep(300);
    on = true; for (const c of cv) pump(c, 0); await measure("枠24枚＋画像 休みなし4本"); on = false;
  }
  if (cfg.mode !== "scale") await (window as any).extra?.({ mygo, log, sleep, st, ui, fold, evs, add, ready, until, cfg, ask, setTick: (f: any) => evTick = f });
  mygo.call("Core.Log", "END");
})().catch(e => mygo.call("Core.Log", "ERR " + e.stack));
