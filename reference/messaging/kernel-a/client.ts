import { BUILD, type Down, type Row, type Up } from "./proto";
import type { Break } from "./kernel";
/** 画面側の写し。送信箱(outbox)は再読み込みしても残る場所に置く */
export class Replica {
  v = 0; db = ""; rows = new Map<string, Row>(); n = 0; lastHeard = -Infinity;
  constructor(public send: (m: Up) => void, public outbox: Map<string, Up>, public frames: () => Record<string, string>, public now: () => number, public br: Break = {}, public build = BUILD) {}
  /** 1秒ごと・つながった時・知らせが届いた時に呼ぶ。鼓動、受け取り確認、映った証拠、送り直しを1つで兼ねる */
  beat() { this.send({ t: "have", build: this.build, db: this.db, v: this.v, n: this.n++, frames: this.frames(), ts: this.now() }); for (const m of this.outbox.values()) this.send(m); }
  do(m: Up & { id: string }) { this.outbox.set(m.t + m.id, m); this.send(m); }
  recv(m: Down) {
    if (m.t === "live") return;
    if (m.build !== this.build && !this.br.build) return;
    this.lastHeard = this.now();
    if (m.db !== this.db) { if (m.from !== 0) return; this.db = m.db; this.v = 0; this.rows.clear(); }
    if (m.from > this.v && !this.br.gap) { this.send({ t: "have", build: this.build, db: this.db, v: this.v, n: this.n++, frames: this.frames(), ts: this.now() }); return; }
    for (const r of m.rows) { const o = this.rows.get(r.k); if (this.br.rowver || !o || r.v > o.v) this.rows.set(r.k, r); }
    this.v = this.br.rowver ? m.to : Math.max(this.v, m.to);
    for (const [k, c] of this.outbox) { if (c.t === "have") continue; const r = this.rows.get("run:" + c.id); if (r && r.t === "run" && (c.t !== "cancel" || !["thinking", "done", "applying", "reverting"].includes(r.state))) this.outbox.delete(k); if (c.t === "cancel" && this.rows.has("run:stop^" + c.id)) this.outbox.delete(k); }
  }
  say(id: string): string {
    if (this.outbox.has("cancel" + id)) return "止めています";
    const r = this.rows.get("run:" + id); if (!r || r.t !== "run") return "送っています";
    if (r.state !== "done") return ({ thinking: "考え中", applying: "書いています", reverting: "戻しています", stopped: "止めて、元に戻しました", interrupted: "途中で落ちたので、元に戻しました", conflict: "人の変更とぶつかったので、当てていません", kept: "あとの変更が重なっているので、そのまま残しています" } as any)[r.state];
    const fs = Object.entries(r.files).map(([f, h]) => { const x = this.rows.get("file:" + f); return x?.t === "file" && x.hash === h ? (x.shown ? 2 : 1) : 0; });
    const m = Math.min(...fs); return m === 2 ? "直して、画面に映りました" : m === 1 ? "直しました。画面は確認中" : "直しました。そのあと別の変更があります";
  }
}
