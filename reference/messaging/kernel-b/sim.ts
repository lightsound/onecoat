import { Database } from "bun:sqlite";
import { Kernel, Conn, type Break, type Fs } from "./kernel";
import { Replica } from "./client";
import type { Down, Up } from "./proto";
class Crash extends Error {}
class Bad extends Error {}
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const H = (c: string | null) => c === null ? "none" : "h" + Bun.hash(c).toString(36);
const FILES = ["a", "b", "c"];
export const stats: Record<string, number> = {}; const bump = (k: string) => { stats[k] = (stats[k] ?? 0) + 1; };

export function run(seed: number, br: Break = {}, steps = 60, trace = false) {
  const R = rng(seed), int = (n: number) => Math.floor(R() * n), pick = <T>(a: T[]) => a[int(a.length)]!;
  let now = 0, uniq = 0, crashIn = -1; const log: string[] = []; const T = (s: string) => { if (trace) log.push(now + " " + s); };
  const db = new Database(":memory:");
  const disk = new Map<string, string | null>(FILES.map(f => [f, f === "c" && R() < .5 ? null : "orig-" + f])); const human = new Map(disk);   // 人が最後に書いた物
  const tick = (where: string) => { if (crashIn > 0 && --crashIn === 0) { crashIn = -1; bump("crash@" + where); T("CRASH at " + where); throw new Crash(); } };
  const humanWrite = (f: string, over?: boolean) => { const c = (over ? "human" : (disk.get(f) ?? "human")) + "+H" + ++uniq; if (over) for (const t of (disk.get(f) ?? '').match(/<r\d+>/g) ?? []) lost.add(f + t.slice(1, -1)); disk.set(f, c); human.set(f, c); T(`human ${f}`); vite(f); bump("human"); };
  const lost = new Set<string>();
  let slip = 0; // 入れ替えの直前直後に人の保存を割り込ませる確率
  const isTmp = (f: string) => f.includes("~");
  const fs: Fs = {
    read: f => disk.get(f) ?? null,
    put: (t, c) => { tick("put"); if (c === null) disk.delete(t); else disk.set(t, c); tick("put後"); },
    exchange: (f, t) => {
      if (R() < slip) { humanWrite(f, R() < .5); bump("割り込み保存"); } tick("入替前");
      const x = disk.get(f) ?? null, y = disk.get(t) ?? null; disk.set(f, y); if (x === null) disk.delete(t); else disk.set(t, x); vite(f); T(`exchange ${f} : ${disk.get(f)}`); tick("入替後");
      if (R() < slip) { humanWrite(f, R() < .5); bump("割り込み保存"); }
    },
    tmps: () => [...disk.keys()].filter(isTmp),
    rm: t => { tick("rm"); if (disk.has(t)) disk.delete(t); },
  };
  // Vite と iframe: 変化に気づき（時々見落とす）、読み、映す
  let frames = new Map<string, { shown: string | null; q: (string | null)[] }>(); const seen: { f: string; h: string; t: number }[] = [];
  const show = (f: string, c: string | null) => { frames.get(f)!.shown = c; };
  function vite(f: string) { if (isTmp(f)) return; const fr = frames.get(f); if (fr && R() < .9) fr.q.push(R() < .5 ? disk.get(f) ?? null : (undefined as any)); }
  const reload = (f: string) => frames.set(f, { shown: disk.get(f) ?? null, q: [] });
  FILES.forEach(reload);
  const hashes = () => Object.fromEntries(FILES.filter(f => frames.has(f)).map(f => [f, H(frames.get(f)!.shown)]));

  let k: Kernel | null = null, frozen = false, conn: Conn | null = null; let ais: { id: string; token: string; base: Record<string, string | null> }[] = [];
  const starts = new Map<string, number>(); const snaps = new Map<number, string>(); const fileCommit = new Map<string, number>();
  let up: any[] = [], down: Down[] = [];
  const snap = (kk: Kernel) => JSON.stringify(kk.rows(-1).filter(r => r.v > 0).map(r => [r.k, r.v, r.t === "run" ? r.state : r.hash + r.shown]).sort());
  const ports = {
    fs, db, hash: H,
    merge(cur: any, from: any, to: any) { const tags = (x: any) => (x ?? '').match(/<r\d+>/g) ?? []; const del = tags(from).filter((t: string) => !tags(to).includes(t)); let c = cur; for (const t of del) { if (!c?.includes(t)) return undefined; c = c.replace(t, ''); } return c === 'new' ? null : c; },
    startAI(id: string, token: string, base: any) { tick("AI起動前"); starts.set(id, (starts.get(id) ?? 0) + 1); ais.push({ id, token, base }); T("ai start " + id); },
    killAI(id: string) { if (R() < .5) ais = ais.filter(a => a.id !== id); },
    onCommit(v: number) { if (k) { snaps.set(v, snap(k)); track(k); } else pend = v; tick("確定後"); },
    onShown(f: string, h: string, ts?: number) {
      if (H(disk.get(f) ?? null) !== h) throw new Bad(`映ったと言ったがディスクは別物 ${f}`);
      if (ts === undefined || (fileCommit.get(f) ?? 0) > ts) throw new Bad(`変える前に見た画面を証拠にした ${f}`);
      if (!seen.some(s => s.f === f && s.h === h && s.t === ts)) throw new Bad(`映っていないのに映ったと言った ${f}`);
      bump("映った");
    },
  };
  let pend: number | null = null; const lastHash = new Map<string, string>();
  const ended = new Map<string, string>();
  const track = (kk: Kernel) => { for (const r of kk.rows(-1)) {
    if (r.t === "run") { const e = ended.get(r.k); if (e && e !== r.state) throw new Bad(`「${e}」と言った後で「${r.state}」になった`); if (["stopped", "interrupted", "conflict", "kept"].includes(r.state)) ended.set(r.k, r.state); continue; }
    const f = r.k.slice(5); if (lastHash.get(r.k) !== r.hash) { lastHash.set(r.k, r.hash); fileCommit.set(f, now); }
    if (r.shown && !seen.some(s => s.f === f && s.h === r.hash && s.t >= fileCommit.get(f)!)) throw new Bad(`映った証拠が無いのに映ったまま ${f}`);
  } };
  const outbox = new Map<string, Up>(); let ui: Replica; const mine = new Set<string>(); let lastV = 0;
  const mkUi = (build?: string) => { ui = new Replica(m => { if (conn || true) up.push(structuredClone(m)); }, outbox, () => { const h = hashes(); for (const f in h) seen.push({ f, h: h[f]!, t: now }); return h; }, () => now, br, build); lastV = 0; };
  mkUi();
  const link = () => { if (k && !conn) { up = []; down = []; conn = k.connect(m => down.push(structuredClone(m))); ui.beat(); } };
  const die = () => { k = null; conn = null; up = []; down = []; frozen = false; if (R() < .6) ais = []; };
  const guard = (f: () => void) => { try { f(); return true; } catch (e) { if (e instanceof Crash) { die(); return false; } throw e; } };
  const boot = () => { if (k) return; frozen = false; guard(() => { pend = null; const nk = new Kernel(ports as any, br); k = nk; snaps.set(nk.v, snap(nk)); track(nk); }); bump("起動"); T("boot " + (k ? "ok" : "crashed")); link(); check(); };

  /** 今のコードは、人が最後に書いた物 ＋「done」の直し だけで説明できるか */
  function check() {
    if (!k || crashIn > 0 && false) return;
    const runs = db.query<any, []>("select w.*, r.state from wr w join run r on r.id=w.run").all();
    for (const f of FILES) {
      let cur = disk.get(f) ?? null, n = 0;
      if (db.query("select 1 from saved where file=? and content=?").get(f, human.get(f)!)) { bump("取り置き"); human.set(f, cur); }
      const strip = (x: string | null) => x === null || x === "new" ? null : x.replace(/<r\d+>/g, "").replace(/^new$/, "") || null;
      if (strip(cur) !== strip(human.get(f)!)) throw new Bad(`${f} 人の保存が消えた: 今=${cur} 人=${human.get(f)}`);
      for (const r of runs) if (r.file === f && r.state === "done" && !lost.has(f + r.run) && !(cur ?? "").includes(`<${r.run}>`)) throw new Bad(`done の直し ${r.run} が ${f} から消えた 今=${cur}`);
      if (new Set((cur ?? "").match(/<r\d+>/g) ?? []).size !== ((cur ?? "").match(/<r\d+>/g) ?? []).length) throw new Bad("同じ直しが2回入った " + cur);
      for (const r of runs) if (r.file === f && ["stopped", "interrupted", "conflict"].includes(r.state) && (disk.get(f) ?? "").includes(`<${r.run}>`)) throw new Bad(`${r.state} と言った直し ${r.run} が ${f} に残っている`);
    }
    for (const t of disk.keys()) if (isTmp(t) && k) throw new Bad("一時ファイルが残った " + t);
    for (const [id, n] of starts) if (n > 1) throw new Bad(`${id} をAIに ${n} 回頼んだ`);
  }
  function checkUi() {
    if (ui.v < lastV) throw new Bad("画面の番号が戻った"); lastV = ui.v;
    if (ui.v && ui.build === "b1") { const s = JSON.stringify([...ui.rows.values()].filter(r => r.v > 0).map(r => [r.k, r.v, r.t === "run" ? r.state : r.hash + r.shown]).sort()); const t = snaps.get(ui.v); if (t !== undefined && t !== s) throw new Bad(`画面の写しが番号 ${ui.v} の本体と違う`); }
  }
  const toCore = (i: number, keep = false) => { if (!k || !conn || frozen || !up.length) return; const m = keep ? up[i] : up.splice(i, 1)[0]; T("up " + JSON.stringify(m)); guard(() => k!.recv(conn!, m)); };
  const toUi = (i: number, keep = false) => { if (!down.length) return; const m = keep ? down[i] : down.splice(i, 1)[0]; ui.recv(m as Down); checkUi(); };
  const frameStep = (f: string) => { const fr = frames.get(f); if (fr?.q.length) { const c = fr.q.shift(); show(f, c === undefined ? disk.get(f) ?? null : c); } };
  const aiFinish = (i: number) => { const a = ais.splice(i, 1)[0]; if (!a || !k || frozen) return; const out = (f: string, cur: string | null) => (cur ?? 'new') + `<${a.id}>`; T("ai done " + a.id); guard(() => k!.aiDone(a.id, a.token, out)); };

  const act = () => {
    now++; const x = int(100);
    if (x < 14) { const id = "r" + ++uniq; mine.add(id); const fs = FILES.filter(() => R() < .5); ui.do({ t: "start", id, file: "a", files: fs.length ? fs : ["b"] }); T("ask " + id); bump("頼む"); }
    else if (x < 21) { if (mine.size) { const id = pick([...mine]); ui.do({ t: "cancel", id }); T("cancel " + id); bump("止める"); } }
    else if (x < 40) toCore(0);
    else if (x < 45) { if (up.length) { bump("追い越し"); toCore(int(up.length)); } }
    else if (x < 48) { if (up.length) { bump("二重"); toCore(int(up.length), true); } }
    else if (x < 50) { if (up.length) { bump("抜け"); up.splice(int(up.length), 1); } }
    else if (x < 62) toUi(0);
    else if (x < 65) { if (down.length) { bump("追い越し"); toUi(int(down.length)); } }
    else if (x < 67) { if (down.length) { bump("二重"); toUi(int(down.length), true); } }
    else if (x < 69) { if (down.length) { bump("抜け"); down.splice(int(down.length), 1); } }
    else if (x < 77) { if (ais.length) aiFinish(int(ais.length)); }
    else if (x < 83) frameStep(pick(FILES));
    else if (x < 86) humanWrite(pick(FILES), R() < .3);
    else if (x < 88) { if (k && !frozen) guard(() => k!.poke(R() < .5 ? pick(FILES) : undefined)); }
    else if (x < 91) { ui.beat(); }
    else if (x < 92) { crashIn = 1 + int(12); }
    else if (x < 93) { die(); bump("強制終了"); T("kill"); }
    else if (x < 95) boot();
    else if (x < 96) { frozen = true; bump("固まる"); }
    else if (x < 97) { if (frozen) { die(); boot(); } }
    else if (x < 98) { const b = R() < .3 ? "b0" : undefined; if (b) bump("古い版"); up = []; down = []; if (k && conn && !frozen) { const c = conn; conn = null; guard(() => k!.disconnect(c)); } conn = null; mkUi(b); link(); bump("画面の読み直し"); T("ui reload " + b); }
    else if (x < 99) { up.splice(int(up.length + 1), 0, pick<any>([null, 5, { t: "start" }, { t: "rm", id: "x" }, { t: "have", build: "b1", v: "x" }, { t: "have", build: "b0", db: "", v: 0, n: 1e6, frames: {} }])); bump("変な便り"); }
    else { const f = pick(FILES); if (R() < .5) reload(f); else frames.delete(f), bump("枠が落ちる"), reload(f); }
    if (k && crashIn < 0) check();
  };
  const fail = (e: any) => { if (e instanceof Bad) return { seed, msg: e.message, log }; throw e; };
  try {
    slip = R() < .5 ? .15 : 0; boot();
    for (let i = 0; i < steps; i++) act();
    // ── 静まらせる: 新しい故障を止め、届く物を全部届ける。食い違いが1つも残ってはいけない
    crashIn = -1; slip = 0; if (frozen) die(); if (ui!.build !== "b1") { up = []; down = []; if (conn && k) { const c = conn; conn = null; (k as Kernel).disconnect(c); } mkUi(); }
    boot(); link(); now++;
    for (let r = 0; r < 8; r++) { while (ais.length) aiFinish(0); (k as any as Kernel).poke(); now++; for (const f of FILES) { while (frames.get(f)!.q.length) frameStep(f); if (frames.get(f)!.shown !== disk.get(f)) reload(f); } ui!.beat(); while (up.length || down.length) { while (up.length) toCore(0); while (down.length) toUi(0); } check(); }
    if (outbox.size) throw new Bad("送信箱に残った " + [...outbox.keys()]);
    const kk = k as any as Kernel; if (ui!.v !== kk.v) throw new Bad("最後まで番号が追いつかない");
    for (const id of mine) {
      const s = db.query<any, [string]>("select * from run where id=?").get(id)?.state, said = ui!.say(id); bump("結末:" + s);
      const ws = db.query<any, [string]>("select * from wr where run=?").all(id);
      const truth = s === "done" ? (ws.every(w => disk.get(w.file) === w.after && frames.get(w.file)!.shown === w.after) ? "直して、画面に映りました" : "直しました。そのあと別の変更があります") : null;
      if (["thinking", "applying", "reverting"].includes(s)) throw new Bad(id + " が途中のまま " + s);
      if (truth && said !== truth) throw new Bad(`${id}: 言葉「${said}」/ 本当「${truth}」`);
      if (!truth && !/戻しました|当てていません|残しています/.test(said)) throw new Bad(`${id}: 言葉「${said}」/ 状態 ${s}`);
    }
    return null;
  } catch (e) { return fail(e); } finally { db.close(); }
}
if (import.meta.main) {
  const [a, b, brk] = process.argv.slice(2); const from = +(a ?? 0), n = +(b ?? 2000); const br: Break = brk ? { [brk]: true } as any : {};
  const t0 = performance.now(); const fails: Record<string, number> = {}; let first: any = null, cnt = 0, firstAt = 0;
  for (let i = 0; i < n; i++) { const r = run(from + i, br); if (r) { cnt++; first ??= r; firstAt ||= i + 1; const key = r.msg.replace(/[a-z]\d+|=.*|「.*|[abc] /g, ""); fails[key] = (fails[key] ?? 0) + 1; if (!brk && cnt > 20) break; } }
  console.log(JSON.stringify({ brk: brk ?? "なし", n, 破れ: cnt, firstAt, first: first && [first.seed, first.msg], fails, 秒: +((performance.now() - t0) / 1000).toFixed(1), stats: brk ? undefined : stats }));
}
