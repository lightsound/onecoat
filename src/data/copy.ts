import type { Down, Run, Up } from "../../contract/page";
/** 本体の記録の写し。1枚の画面が1つ持つ。抜けたら取り直し、頼みは現れるまで送り直す */
export class Copy {
  private v = 0;
  private readonly runs = new Map<string, Run>();
  private readonly outbox = new Map<string, Up>();
  private readonly post: (m: Up) => void;
  private readonly changed: (all: Run[]) => void;
  constructor(post: (m: Up) => void, changed: (all: Run[]) => void = () => {}) {
    this.post = post;
    this.changed = changed;
  }
  all = () => [...this.runs.values()];
  get waiting() {
    return this.outbox.size > 0;
  }
  /** つながったとき、つなぎ直したとき、ときどき。どこまで知っているかを言い、残りの頼みを送り直す */
  join() {
    this.post({ t: "have", v: this.v });
    for (const m of this.outbox.values()) this.post(m);
  }
  hear(m: Down) {
    switch (m.t) {
      case "rows":
        if (m.from > this.v) {
          this.post({ t: "have", v: this.v });
          return;
        }
        for (const r of m.runs) {
          this.runs.set(r.id, r);
          this.outbox.delete(`ask ${r.id}`);
          if (r.state === "undone" || r.state === "failed" || r.kept) this.outbox.delete(`undo ${r.id}`);
        }
        this.v = m.to;
        // 「変わりなし」の返事では知らせない（知らせると、画面が同じ物を作り直す）
        if (m.runs.length > 0) this.changed(this.all());
        return;
      case "live":
      case "code":
      case "look":
        return;
    }
  }
  private want(key: string, m: Up) {
    this.outbox.set(key, m);
    this.post(m);
  }
  /** at は、指している所。あれば、その所への頼みになる */
  ask(text: string, at?: { file: string; line: number; path?: string; others?: readonly string[] }) {
    const id = crypto.randomUUID();
    this.want(`ask ${id}`, at ? { t: "ask", id, text, at } : { t: "ask", id, text });
    return id;
  }
  undo(id: string) {
    this.want(`undo ${id}`, { t: "undo", id });
  }
}
