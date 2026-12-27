import type { Database } from "bun:sqlite";
import { BUILD, checkUp, type Down, type Row, type RunState, type Up } from "./proto";
export interface Fs {
  read(f: string): string | null;
  put(tmp: string, c: string | null): void;   // 一時ファイルを書いて確実に残す
  exchange(f: string, tmp: string): void;     // 2つを一瞬で入れ替える（renameat2/renamex_np）
  rm(tmp: string): void;
  tmps(): string[];                           // 残っている一時ファイル
}
export interface Ports {
  fs: Fs; db: Database; hash(c: string | null): string;
  startAI(id: string, token: string, base: Record<string, string | null>): void;
  killAI(id: string): void;
  merge(cur: string | null, from: string | null, to: string | null): string | null | undefined; // from→to の変更を今の中身へ。ぶつかれば undefined
  onCommit?(v: number): void; onShown?(f: string, h: string, ts: number | undefined): void;
}
// 検査が本当に効いているかを確かめるため、約束を1つずつ壊すスイッチ
export type Break = Partial<Record<"dedupe" | "rowver" | "gap" | "token" | "cas" | "peek" | "journal" | "evidence" | "fresh" | "clear"  | "settle" | "build" | "durable", true>>;

export const SCHEMA = `
create table if not exists meta(k text primary key, val) strict_dummy;`.replace(" strict_dummy", "") + `
create table if not exists run(id text primary key, state text not null, goal text, did text, token text, v int not null);
create table if not exists saved(file text, content text);
create table if not exists wr(run text, file text, before text, after text, primary key(run,file));
create table if not exists file(file text primary key, hash text, shown int not null, v int not null);
create index if not exists run_v on run(v); create index if not exists file_v on file(v);`;

export class Conn { have = 0; n = -1; ok = false; constructor(public send: (m: Down) => void) {} }

export class Kernel {
  v = 0; dbid = ""; conns = new Set<Conn>(); epoch = 0; private dirty = false; dropped = 0;
  private q;
  constructor(public p: Ports, public br: Break = {}) {
    const db = p.db; db.exec(SCHEMA);
    db.query("insert or ignore into meta values('v',0),('epoch',0),('db',?)").run(crypto.randomUUID());
    this.q = {
      meta: db.query<{ val: any }, [string]>("select val from meta where k=?"), setv: db.query("update meta set val=? where k='v'"),
      run: db.query<any, [string]>("select * from run where id=?"), runs: db.query<any, [number]>("select * from run where v>?"),
      ins: db.query("insert into run values(?,?,null,null,?,?) on conflict(id) do nothing"),
      st: db.query("update run set state=?,goal=?,did=?,v=? where id=?"),
      wrs: db.query<any, [string]>("select * from wr where run=?"), addwr: db.query("insert or replace into wr values(?,?,?,?)"), after: db.query("update wr set after=? where run=? and file=?"), ba: db.query("update wr set before=?,after=? where run=? and file=?"),
      file: db.query<any, [string]>("select * from file where file=?"), files: db.query<any, [number]>("select * from file where v>?"),
      setf: db.query("insert into file values(?,?,?,?) on conflict(file) do update set hash=excluded.hash,shown=excluded.shown,v=excluded.v"),
      mid: db.query<any, []>("select * from run where state in ('thinking','applying','reverting')"),
    };
    this.boot();
  }
  private tx<T>(f: () => T): T {
    const r = this.p.db.transaction(() => { this.dirty = false; const r = f(); if (this.dirty) this.q.setv.run(this.v + 1); return r; })();
    if (this.dirty) { this.v++; this.dirty = false; this.p.onCommit?.(this.v); this.push(); }
    return r;
  }
  private next() { this.dirty = true; return this.v + 1; }
  private setRun(id: string, s: RunState, goal: string | null = null, did: string[] | null = null) { this.q.st.run(s, goal, did && JSON.stringify(did), this.next(), id); }

  // ───── 起動 ＝ 片づけ ＝ 停止と同じ道。途中の仕事は必ず元に戻す
  private boot() {
    this.v = this.q.meta.get("v")!.val; this.dbid = this.q.meta.get("db")!.val;
    this.p.db.query("update meta set val=val+1 where k='epoch'").run(); this.epoch = this.q.meta.get("epoch")!.val;
    for (const r of this.q.mid.all()) {
      if (r.state === "thinking") this.tx(() => this.setRun(r.id, "interrupted"));
      else {
        let goal = r.goal, did: string[] = r.did ? JSON.parse(r.did) : [];
        if (r.state === "applying") { goal = "interrupted"; did = this.q.wrs.all(r.id).filter(w => w.after !== null && w.after !== w.before && this.settle(w.file, w.before, w.after, this.tmp(r.id, w.file, "a"))).map(w => w.file); this.tx(() => this.setRun(r.id, "reverting", goal, did)); }
        this.revert(r.id, goal, did, true);
      }
    }
    if (!this.br.settle) for (const t of this.p.fs.tmps()) this.p.fs.rm(t);
    this.tx(() => { for (const f of this.q.files.all(-1)) this.setFile(f.file, true); });
  }

  // ───── ファイルを変える唯一の門
  /** f の中身が from のときだけ to にする。人の保存が割り込んだら必ず人の側を残す。
   *  ok=変えた no=触っていない mixed=割り込んだ人の保存に、こちらの直しが混ざったかもしれない。成功時は tmp に元の中身が残る（落ちた時の証拠） */
  private cas(f: string, from: string | null, to: string | null, tmp: string): "ok" | "no" | "mixed" {
    const { fs } = this.p;
    if (!this.br.cas && fs.read(f) !== from) return "no";
    fs.put(tmp, to); fs.exchange(f, tmp);
    return this.br.cas || this.br.peek ? "ok" : this.look(f, from, to, tmp);
  }
  private look(f: string, from: string | null, to: string | null, tmp: string): "ok" | "no" | "mixed" {
    const { fs } = this.p;
    let out = fs.read(tmp), mine = to, mixed = false;
    if (out === from) return "ok";
    // 押し出した中身が知らない物＝人の保存。人が書いた一番新しい物が表に残るまで戻す
    for (;;) {
      if (fs.read(f) !== mine) return "mixed";                      // もう人がさらに上書きした
      fs.exchange(f, tmp); const back = fs.read(tmp);
      if (back === mine) return mixed ? "mixed" : "no";
      mixed = true; mine = out; out = back;                         // 戻す間にも保存された → もう一度
    }
  }
  /** 落ちた時に残っていた一時ファイルから、入れ替えたかどうかを決める。true=直しが入った（戻す必要がある） */
  private settle(f: string, from: string | null, to: string | null, tmp: string): boolean {
    const { fs } = this.p; if (this.br.settle) return fs.read(f) === to; const t = fs.read(tmp);
    if (t === null && from === null) return fs.read(f) !== null;    // 新しく作ったファイルは証拠が残らない。今あるなら「入った」とみなす
    if (t === null || t === to) return false;                       // 入れ替える前、または戻した後
    if (t === from) return true;                                    // 入れ替えた後
    if (fs.read(f) === to) return this.look(f, from, to, tmp) !== "no"; // 人の保存が挟まっていた
    this.p.db.query("insert into saved values(?,?)").run(f, t); return true; // どちらが新しいか決められない。捨てずに取っておいて人に見せる
  }
  private tmp = (id: string, f: string, d: "a" | "b") => `${id}~${f}~${d}`;

  /** 直しは「どこを、どう変えるか」。書く瞬間の最新の中身に当てる */
  private apply(id: string, edit: (f: string, cur: string | null) => string | null | undefined) {
    const did: string[] = []; let goal: RunState | null = null; const files: string[] = this.q.wrs.all(id).map(w => w.file);
    const plan = (f: string) => { const cur = this.p.fs.read(f), to = edit(f, cur); if (to === undefined) return false; this.q.ba.run(cur, to, id, f); return true; };
    if (!this.tx(() => { if (!files.every(plan)) return false; this.setRun(id, "applying"); return true; })) { this.tx(() => this.setRun(id, "conflict")); return; }
    for (const f of files) {
      for (let n = 0; ; n++) {
        const w = this.q.wrs.all(id).find(w => w.file === f); if (w.after === w.before) break;
        const t = this.tmp(id, f, "a"), r = this.cas(f, w.before, w.after, t);
        if (r === "ok") { did.push(f); break; } if (r === "mixed") { goal = "kept"; break; }
        this.p.fs.rm(t); if (n > 20 || !this.tx(() => plan(f))) { goal = "conflict"; break; }   // 人が先に保存した → 最新に当て直す
      }
      if (goal) break;
    }
    if (goal) { this.tx(() => this.setRun(id, "reverting", goal, did)); this.revert(id, goal, did); }
    else this.tx(() => { this.setRun(id, "done"); for (const f of files) this.setFile(f); });
    for (const f of files) this.p.fs.rm(this.tmp(id, f, "a"));
  }
  private revert(id: string, goal: RunState, did: string[], boot = false) {
    let kept = goal === "kept"; const files: string[] = this.q.wrs.all(id).map(w => w.file);
    for (const f of files) if (did.includes(f)) {
      const tb = this.tmp(id, f, "b"), row = () => this.q.wrs.all(id).find(w => w.file === f); let w = row();
      if (boot) this.settle(f, w.after, w.before, tb);
      for (let n = 0; ; n++) {
        const cur = this.p.fs.read(f); if (cur === w.before) break;
        if (cur !== w.after) { const m = n > 20 ? undefined : this.p.merge(cur, w.after, w.before); if (m === undefined) { kept = true; break; }
          this.p.fs.rm(tb); this.tx(() => this.q.ba.run(m, cur, id, f)); w = row(); if (m === cur) break; }      // 重なった変更は残し、自分の分だけ戻す
        const r = this.cas(f, w.after, w.before, tb); if (r === "ok") break; if (r === "mixed") { kept = true; break; }
      }
    }
    this.tx(() => { this.setRun(id, kept ? "kept" : goal); for (const f of files) this.setFile(f); });
    for (const f of did) this.p.fs.rm(this.tmp(id, f, "b"));
  }

  // ───── ファイルの今（見張りは「気づきのきっかけ」だけ。答えは毎回読み直す）
  private setFile(f: string, reset = false) {
    const h = this.p.hash(this.p.fs.read(f)), o = this.q.file.get(f);
    if (!o || o.hash !== h || (reset && o.shown)) this.q.setf.run(f, h, this.br.clear && o && !reset ? o.shown : 0, this.next());
  }
  poke(f?: string) { this.tx(() => { for (const x of f ? [f] : this.q.files.all(-1).map(r => r.file)) this.setFile(x); }); }

  // ───── 外からの言葉
  connect(send: (m: Down) => void) { const c = new Conn(send); this.conns.add(c); return c; }
  disconnect(c: Conn) { this.conns.delete(c); this.tx(() => { for (const f of this.q.files.all(-1)) if (f.shown) this.q.setf.run(f.file, f.hash, 0, this.next()); }); }
  recv(c: Conn, m: unknown) {
    if (!checkUp(m)) { this.dropped++; return; }
    if (m.t === "have") return this.onHave(c, m);
    if (!c.ok) { this.dropped++; return; }           // 名乗りと版が合うまで何も受けない
    if (m.t === "start") this.start(m.id, m.files ?? [m.file]); else this.cancel(m.id);
  }
  private onHave(c: Conn, m: Up & { t: "have" }) {
    if (m.build !== BUILD && !this.br.build) { this.dropped++; c.ok = false; return; }
    if (m.n <= c.n) return; c.n = m.n; c.ok = true;
    const v = m.db === this.dbid ? m.v : 0;
    this.tx(() => {
      for (const r of this.q.files.all(-1)) {
        const h = m.frames[r.file];
        this.setFile(r.file); const cur = this.q.file.get(r.file);
        const ok = this.br.evidence ? h !== undefined : h === cur.hash && (this.br.fresh || v >= cur.v);
        if (!cur.shown && ok) { this.q.setf.run(r.file, cur.hash, 1, this.next()); this.p.onShown?.(r.file, cur.hash, m.ts); }
        else if (cur.shown && h !== cur.hash) this.q.setf.run(r.file, cur.hash, 0, this.next());
      }
    });
    c.have = v; this.sendRows(c);                    // 変化が無くても必ず返す（返事が鼓動になる）
  }
  private mem = new Set<string>();
  private start(id: string, files: string[]) {
    if (this.br.dedupe) { if (this.mem.has(id)) return; this.mem.add(id); this.p.db.query("delete from run where id=? and state!='stopped'").run(id); }
    const token = `${this.epoch}.${id}`; const base: Record<string, string | null> = {};
    const fresh = this.tx(() => {
      if (!this.q.ins.run(id, "thinking", token, this.v + 1).changes) return false;
      this.next(); for (const f of files) { base[f] = this.p.fs.read(f); this.q.addwr.run(id, f, base[f], null); this.setFile(f); } return true;
    });
    if (fresh) this.p.startAI(id, token, base);
  }
  cancel(id: string) {
    const r = this.q.run.get(id);
    if (!r) return;                                 // 頼みより先に着いた「止めて」は、送信箱が1秒後にもう一度送る
    if (r.state === "thinking") { this.tx(() => this.setRun(id, "stopped")); this.p.killAI(id); }
    else if (r.state === "done") {
      const ws = this.q.wrs.all(id).filter(w => w.after !== w.before);
      if (ws.some(w => { const c = this.p.fs.read(w.file); return c !== w.after && this.p.merge(c, w.after, w.before) === undefined; })) { this.tx(() => { this.setRun(id, "kept"); for (const w of ws) this.setFile(w.file); }); return; }
      const did = ws.map(w => w.file); this.tx(() => this.setRun(id, "reverting", "stopped", did)); this.revert(id, "stopped", did); }
  }
  aiDone(id: string, token: string, after: (f: string, cur: string | null) => string | null | undefined) {
    const r = this.q.run.get(id);
    if (!this.br.token && (!r || r.state !== "thinking" || r.token !== token)) { this.dropped++; return; }
    this.apply(id, after);
  }
  aiText(id: string, text: string) { for (const c of this.conns) if (c.ok) c.send({ t: "live", id, text }); }

  rows(since: number): Row[] {
    return [...this.q.runs.all(since).map((r: any): Row => ({ k: "run:" + r.id, v: r.v, t: "run", state: r.state,
      files: Object.fromEntries(this.q.wrs.all(r.id).map((w: any) => [w.file, w.after === null ? "" : this.p.hash(w.after)])) })),
      ...this.q.files.all(since).map((f: any): Row => ({ k: "file:" + f.file, v: f.v, t: "file", hash: f.hash, shown: !!f.shown }))];
  }
  private sendRows(c: Conn) { c.send({ t: "rows", build: BUILD, db: this.dbid, from: c.have, to: this.v, rows: this.rows(c.have) }); c.have = this.v; }
  private push() { for (const c of this.conns) if (c.ok && c.have < this.v) this.sendRows(c); }
}
