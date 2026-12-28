import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { Edits, type Merge } from "./edits";
import type { Files } from "./gate";
// 見本の直しは、ファイルの終わりに <番号> の印を足す。印を見れば、どの直しが入っているかが分かる。
const tagsOf = (text: string | null): string[] => (text ?? "").match(/<r\d+>/g) ?? [];
/** from にあって to に無い印を、今の中身から取り除く。もう無ければ、重なったとみなす */
const mergeTags: Merge = (current, from, to) => {
  let out = current;
  for (const tag of tagsOf(from).filter((t) => !tagsOf(to).includes(t))) {
    if (!out?.includes(tag)) return undefined;
    out = out.replace(tag, "");
  }
  return out === "new" ? null : out;
};
const add = (id: string) => (_file: string, current: string | null) => `${current ?? "new"}<${id}>`;
class Crash extends Error {}
/** メモリの中のディスク。門が触るたびに、人の保存や強制終了を差し込める */
function world(random: () => number) {
  const disk = new Map<string, string>();
  const tmps = new Map<string, string>();
  const human = new Map<string, string | null>();
  const lost = new Set<string>();
  const knobs = { crashIn: -1, slip: 0, saves: 0 };
  const tick = () => {
    if (knobs.crashIn > 0 && --knobs.crashIn === 0) {
      knobs.crashIn = -1;
      throw new Crash();
    }
  };
  /** 人が保存する。over なら、AIの直しを消して書き直す（その直しは「人が消した」ので、残っていなくてよい） */
  const humanSave = (file: string, over: boolean) => {
    const now = disk.get(file) ?? null;
    if (over) for (const tag of tagsOf(now)) lost.add(file + tag);
    const text = `${over ? "human" : (now ?? "human")}+H${++knobs.saves}`;
    disk.set(file, text);
    human.set(file, text);
  };
  const maybeSave = (file: string) => {
    if (random() < knobs.slip) humanSave(file, random() < 0.5);
  };
  const files: Files = {
    read: (f) => disk.get(f) ?? null,
    readTmp: (t) => tmps.get(t) ?? null,
    putTmp: (t, c) => {
      tick();
      if (c === null) tmps.delete(t);
      else tmps.set(t, c);
      tick();
    },
    exchange: (f, t) => {
      maybeSave(f);
      tick();
      const mine = tmps.get(t);
      const theirs = disk.get(f);
      if (mine === undefined) disk.delete(f);
      else disk.set(f, mine);
      if (theirs === undefined) tmps.delete(t);
      else tmps.set(t, theirs);
      tick();
      maybeSave(f);
    },
    removeTmp: (t) => {
      tick();
      tmps.delete(t);
    },
    listTmps: () => [...tmps.keys()],
  };
  return { disk, tmps, human, lost, knobs, files, humanSave };
}
const FILES = ["a", "b", "c"];
const strip = (text: string | null) => (text === null || text === "new" ? null : text.replace(/<r\d+>/g, "").replace(/^new$/, "") || null);
/** 記録の1行（どの直しが、どのファイルで、どうなったと言ったか）が、今の中身と合っているか。here は、その直しが今入っているか */
function rowBroken(r: Told, here: boolean, lost: boolean, now: string | null): string | null {
  if (r.state === "done" && !here && !lost) return `${r.file}: 直したと言った ${r.edit} が消えた。今=${now}`;
  if (["stopped", "interrupted", "conflict"].includes(r.state) && here) return `${r.file}: ${r.state} と言った ${r.edit} が残っている。今=${now}`;
  if (["applying", "reverting"].includes(r.state)) return `${r.edit} が途中のまま ${r.state}`;
  return null;
}
/** 今のディスクは、「人が最後に書いた物」と「直したと言った直し」だけで説明できるか。だめなら理由 */
type Told = { edit: string; file: string; state: string };
/** 1つのファイルの今の中身は、説明がつくか */
function fileBroken(w: ReturnType<typeof world>, file: string, rows: readonly Told[], edits: Edits): string | null {
  const now = w.disk.get(file) ?? null;
  // どちらが新しいか決められず、取っておいた中身が人の最後の保存なら、捨てていないのでよい
  if (edits.saved().some((s) => s.file === file && s.content === w.human.get(file))) w.human.set(file, now);
  if (strip(now) !== strip(w.human.get(file) ?? null)) return `${file}: 人の保存が消えた。今=${now} 人=${w.human.get(file)}`;
  const tags = tagsOf(now);
  if (new Set(tags).size !== tags.length) return `${file}: 同じ直しが2回入った ${now}`;
  const mine = rows.filter((r) => r.file === file);
  return mine.map((r) => rowBroken(r, tags.includes(`<${r.edit}>`), w.lost.has(`${file}<${r.edit}>`), now)).find((why) => why !== null) ?? null;
}
function broken(w: ReturnType<typeof world>, db: Database, edits: Edits): string | null {
  const rows = db.query<Told, []>("select w.edit, w.file, e.state from written w join edit e on e.id = w.edit").all();
  for (const file of FILES) {
    const why = fileBroken(w, file, rows, edits);
    if (why) return why;
  }
  return w.tmps.size > 0 ? `一時ファイルが残った ${[...w.tmps.keys()].join(",")}` : null;
}
/** 種から決まる乱数（同じ種なら、同じ順番になる） */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 乱数で動かす1回ぶんの世界。本体（edits）は、落ちるたびに作り直す */
class Sim {
  readonly w: ReturnType<typeof world>;
  readonly db = new Database(":memory:");
  edits: Edits;
  made = 0;
  readonly thinking: string[] = [];
  readonly all: string[] = [];
  readonly random: () => number;
  constructor(random: () => number) {
    this.random = random;
    this.w = world(random);
    for (const f of FILES) {
      if (f === "c" && random() < 0.5) continue;
      this.w.disk.set(f, `orig-${f}`);
      this.w.human.set(f, `orig-${f}`);
    }
    this.w.knobs.slip = random() < 0.5 ? 0.15 : 0;
    this.edits = this.boot();
  }
  int(n: number) {
    return Math.floor(this.random() * n);
  }
  boot() {
    return new Edits(this.db, this.w.files, mergeTags);
  }
  /** 落ちたら、起こし直す（起こし直しの途中でも落ちうる） */
  guarded(act: () => void) {
    try {
      act();
    } catch (why) {
      if (!(why instanceof Crash)) throw why;
      while (!this.reboot());
    }
  }
  /** 起こし直す。その途中で落ちたら false */
  private reboot(): boolean {
    try {
      this.edits = this.boot();
      return true;
    } catch (again) {
      if (!(again instanceof Crash)) throw again;
      return false;
    }
  }
  ask() {
    const id = `r${++this.made}`;
    const picked = FILES.filter(() => this.random() < 0.5);
    this.guarded(() => {
      if (this.edits.begin(id, picked.length ? picked : ["b"])) this.thinking.push(id);
      this.all.push(id);
    });
  }
  answer() {
    const id = this.thinking.splice(this.int(this.thinking.length), 1)[0];
    if (id) this.guarded(() => void this.edits.apply(id, add(id)));
  }
  cancel() {
    const id = this.all[this.int(this.all.length)];
    if (id) this.guarded(() => void this.edits.cancel(id));
  }
  /** 100のうちの x で、次に起きる事を選ぶ: 頼む25、当てる30、止める15、人の保存15、強制終了の予約8、起こし直し7 */
  step(x: number) {
    if (x < 25) this.ask();
    else if (x < 55) this.answer();
    else if (x < 70) this.cancel();
    else if (x < 85) this.w.humanSave(FILES[this.int(FILES.length)] ?? "a", this.random() < 0.3);
    else if (x < 93) this.w.knobs.crashIn = 1 + this.int(12);
    else this.guarded(() => void (this.edits = this.boot()));
  }
}
/** 頼む、当てる、止める、人の保存、強制終了を、種の順に混ぜて動かす。約束が破れたら、その理由を返す */
function simulate(seed: number, steps: number): string | null {
  const sim = new Sim(rng(seed));
  for (let i = 0; i < steps; i++) {
    sim.step(sim.int(100));
    const why = sim.w.knobs.crashIn < 0 ? broken(sim.w, sim.db, sim.edits) : null;
    if (why) return `種 ${seed} の ${i} 歩目: ${why}`;
  }
  // 静まらせる: 新しい故障を止め、起こし直す。食い違いが1つも残ってはいけない
  sim.w.knobs.crashIn = -1;
  sim.w.knobs.slip = 0;
  sim.edits = sim.boot();
  return broken(sim.w, sim.db, sim.edits);
}
const setup = (first: Record<string, string>) => {
  const w = world(() => 1);
  for (const [f, text] of Object.entries(first)) {
    w.disk.set(f, text);
    w.human.set(f, text);
  }
  const db = new Database(":memory:");
  return { w, db, edits: new Edits(db, w.files, mergeTags) };
};
test("直しを当てると「直した」になり、戻すと自分の直しだけが消える", () => {
  const { w, edits } = setup({ a: "x" });
  expect(edits.begin("r1", ["a"])).toBe(true);
  expect(edits.apply("r1", add("r1"))).toBe("done");
  expect(w.disk.get("a")).toBe("x<r1>");
  expect(edits.cancel("r1")).toBe("stopped");
  expect(w.disk.get("a")).toBe("x");
});
test("同じ番号の頼みは、1回だけ始める。終わった直しは、もう一度当てられない", () => {
  const { w, edits } = setup({ a: "x" });
  expect(edits.begin("r1", ["a"])).toBe(true);
  expect(edits.begin("r1", ["a"])).toBe(false);
  expect(edits.apply("r1", add("r1"))).toBe("done");
  expect(edits.apply("r1", add("r1"))).toBeNull();
  expect(w.disk.get("a")).toBe("x<r1>");
});
test("AIが読んだあとに人が保存していたら、人の保存を残したまま、最新の中身に当てる", () => {
  const { w, edits } = setup({ a: "x" });
  edits.begin("r1", ["a"]);
  w.humanSave("a", false);
  expect(edits.apply("r1", add("r1"))).toBe("done");
  expect(w.disk.get("a")).toBe("x+H1<r1>");
});
test("当てられない直しは「直していない」になり、どのファイルも変えない", () => {
  const { w, edits } = setup({ a: "x", b: "y" });
  edits.begin("r1", ["a", "b"]);
  expect(edits.apply("r1", (f, cur) => (f === "b" ? undefined : `${cur}<r1>`))).toBe("conflict");
  expect(w.disk.get("a")).toBe("x");
  expect(w.disk.get("b")).toBe("y");
});
test("戻すとき、あとから入った人の変更と、ほかの直しは残す", () => {
  const { w, edits } = setup({ a: "x" });
  edits.begin("r1", ["a"]);
  edits.apply("r1", add("r1"));
  edits.begin("r2", ["a"]);
  edits.apply("r2", add("r2"));
  w.humanSave("a", false);
  expect(edits.cancel("r1")).toBe("stopped");
  expect(w.disk.get("a")).toBe("x<r2>+H1");
});
test("人が書き直して、自分の直しを取り除けないときは、何も変えずに「残した」と言う", () => {
  const { w, edits } = setup({ a: "x" });
  edits.begin("r1", ["a"]);
  edits.apply("r1", add("r1"));
  w.humanSave("a", true);
  expect(edits.cancel("r1")).toBe("kept");
  expect(w.disk.get("a")).toBe("human+H1");
});
test("考えている途中で止めると「止めた」になり、あとから届いた答えは当てない", () => {
  const { w, edits } = setup({ a: "x" });
  edits.begin("r1", ["a"]);
  expect(edits.cancel("r1")).toBe("stopped");
  expect(edits.apply("r1", add("r1"))).toBeNull();
  expect(w.disk.get("a")).toBe("x");
});
test("書いている途中で落ちても、起こし直すと元に戻り、一時ファイルは残らない", () => {
  for (let at = 1; at <= 12; at++) {
    const { w, db, edits } = setup({ a: "x", b: "y" });
    edits.begin("r1", ["a", "b"]);
    w.knobs.crashIn = at;
    let crashed = false;
    try {
      edits.apply("r1", add("r1"));
    } catch (why) {
      if (!(why instanceof Crash)) throw why;
      crashed = true;
    }
    w.knobs.crashIn = -1;
    const again = new Edits(db, w.files, mergeTags);
    // 落ちたのが「直した」と記録する前なら元に戻り、記録したあと（片づけの途中）なら直したまま。どちらでも、記録とコードは合う
    const state = again.state("r1");
    if (!crashed) expect(state).toBe("done");
    expect(["interrupted", "done"]).toContain(state ?? "");
    expect([w.disk.get("a"), w.disk.get("b")]).toEqual(state === "done" ? ["x<r1>", "y<r1>"] : ["x", "y"]);
    expect(w.tmps.size).toBe(0);
  }
});
test("頼む、当てる、止める、人の保存、強制終了をどう混ぜても、人の保存は消えず、言った結果とコードが食い違わない", () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 1_000_000 }), (seed) => {
      const why = simulate(seed, 60);
      if (why) throw new Error(why);
    }),
    { numRuns: 400 },
  );
  // GitHubが貸すMacでは、400通りに5秒より長くかかった（Linuxでは約2秒）。通りの数は減らさず、待つ時間だけを延ばす
}, 60_000);
