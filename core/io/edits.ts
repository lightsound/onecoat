// 直しの記録と、当て方、戻し方（14番、15番）。門（gate.ts）を通して、映すアプリのファイルを変える。
// 約束を守る所なので、待たない普通の同期のコードで書く（docs/code-rules.md）。考え方は reference/messaging/kernel-b/kernel.ts。
// 約束:
// - 直しは、AIが読んだ時ではなく、書く瞬間の最新の中身に当てる。人が先に保存していたら、最新に当て直す。
// - 人の保存は消さない。「戻す」は自分の直しだけを取り消し、あとから入った人やほかのAIの変更は残す。
// - 「止めて」と、落ちたあとの片づけは、「戻す」と同じ1つの道。途中の仕事は、必ず元に戻す。
import type { Database } from "bun:sqlite";
import { afterCrash, swap, type Files } from "./gate";
/**
 * thinking = AIが考えている / applying = 書いている途中 / reverting = 戻している途中（この3つは途中。落ちたら片づける）
 * done = 直した / stopped = 止めた、戻した / interrupted = 落ちたので元に戻した / conflict = 当てられないので直していない
 * kept = 人の変更と重なったので、今の中身を残した（自分の直しを取り除けなかった、または入り混じった）
 */
export type EditState = "thinking" | "applying" | "reverting" | "done" | "stopped" | "interrupted" | "conflict" | "kept";
/** 直しを「どこを、どう変えるか」で渡す。今の中身をもらい、新しい中身を返す。null は「ファイルを消す」、undefined は「当てられない」 */
export type Edit = (file: string, current: string | null) => string | null | undefined;
/** from から to への変更を、今の中身 current に当てる。重なって当てられなければ undefined */
export type Merge = (current: string | null, from: string | null, to: string | null) => string | null | undefined;
type Written = { file: string; before: string | null; after: string | null; planned: number };
type Row = { id: string; state: EditState; goal: EditState | null; did: string | null };
const SCHEMA = `
create table if not exists edit(id text primary key, state text not null, goal text, did text);
create table if not exists written(edit text, file text, before text, after text, planned int not null, primary key(edit, file));
create table if not exists saved(file text, content text);`;
const RETRIES = 20;
export class Edits {
  private readonly q;
  private readonly db: Database;
  private readonly files: Files;
  private readonly merge: Merge;
  constructor(db: Database, files: Files, merge: Merge) {
    this.db = db;
    this.files = files;
    this.merge = merge;
    db.run(SCHEMA);
    this.q = {
      one: db.query<Row, [string]>("select * from edit where id=?"),
      midway: db.query<Row, []>("select * from edit where state in ('thinking','applying','reverting')"),
      add: db.query("insert into edit values(?,'thinking',null,null) on conflict(id) do nothing"),
      set: db.query("update edit set state=?, goal=?, did=? where id=?"),
      written: db.query<Written, [string]>("select file, before, after, planned from written where edit=? order by rowid"),
      addWritten: db.query("insert or replace into written values(?,?,?,null,0)"),
      plan: db.query("update written set before=?, after=?, planned=1 where edit=? and file=?"),
      keep: db.query("insert into saved values(?,?)"),
    };
    this.recover();
  }
  state(id: string): EditState | null {
    return this.q.one.get(id)?.state ?? null;
  }
  /** どちらが新しいか決められず、捨てずに取っておいた中身（人に見せる） */
  saved(): { file: string; content: string }[] {
    return this.db.query<{ file: string; content: string }, []>("select file, content from saved").all();
  }
  private set(id: string, state: EditState, goal: EditState | null = null, did: readonly string[] | null = null) {
    this.q.set.run(state, goal, did && JSON.stringify(did), id);
  }
  private tmp = (id: string, file: string, side: "a" | "b") => `${id}~${file}~${side}`;
  private row(id: string, file: string): Written {
    const w = this.q.written.all(id).find((x) => x.file === file);
    if (!w) throw new Error(`記録に無いファイル: ${id} ${file}`);
    return w;
  }
  /** 落ちたとき、入れ替え終えていたか。決められないときは、中身を取っておき、「入った」とみなして戻す */
  private entered(file: string, from: string | null, to: string | null, tmp: string): boolean {
    const left = afterCrash(this.files, file, from, to, tmp);
    if (left.is === "unsure") this.q.keep.run(file, left.kept);
    return left.is !== "not";
  }
  /** 起動 ＝ 片づけ。途中だった仕事は、必ず元に戻す。作ったときに1回動く */
  private recover() {
    for (const r of this.q.midway.all()) {
      if (r.state === "thinking") {
        this.set(r.id, "interrupted");
        continue;
      }
      let goal: EditState = r.goal ?? "interrupted";
      let did: string[] = r.did ? (JSON.parse(r.did) as string[]) : [];
      if (r.state === "applying") {
        goal = "interrupted";
        did = this.q.written
          .all(r.id)
          .filter((w) => w.planned === 1 && w.after !== w.before && this.entered(w.file, w.before, w.after, this.tmp(r.id, w.file, "a")))
          .map((w) => w.file);
        this.set(r.id, "reverting", goal, did);
      }
      this.revert(r.id, goal, did, true);
    }
    for (const t of this.files.listTmps()) this.files.removeTmp(t);
  }
  /** 直しを始める。files は、この直しが変えるかもしれないファイル。同じ番号は1回だけ（送り直しても、2回は始めない） */
  begin(id: string, files: readonly string[]): boolean {
    return this.db.transaction(() => {
      if (this.q.add.run(id).changes === 0) return false;
      for (const f of files) this.q.addWritten.run(id, f, this.files.read(f));
      return true;
    })();
  }
  /** 今の中身に直しを当てた結果を、記録に書く。当てられなければ false */
  private planOne(id: string, file: string, edit: Edit): boolean {
    const current = this.files.read(file);
    const to = edit(file, current);
    if (to === undefined) return false;
    this.q.plan.run(current, to, id, file);
    return true;
  }
  /** 1つのファイルを、計画した中身に入れ替える。人が先に保存していたら、最新の中身に当て直してやり直す。same は「変える所が無い」 */
  private writeOne(id: string, file: string, edit: Edit): "ok" | "same" | "kept" | "conflict" {
    for (let n = 0; ; n++) {
      const w = this.row(id, file);
      if (w.after === w.before) return "same";
      const tmp = this.tmp(id, file, "a");
      const swapped = swap(this.files, file, w.before, w.after, tmp);
      if (swapped === "ok") return "ok";
      if (swapped === "mixed") return "kept";
      // 人が先に保存した → 最新の中身に当て直す
      this.files.removeTmp(tmp);
      if (n > RETRIES || !this.db.transaction(() => this.planOne(id, file, edit))()) return "conflict";
    }
  }
  /** AIの答えを、書く瞬間の最新の中身に当てる。考えている途中（thinking）の直しだけが当てられる */
  apply(id: string, edit: Edit): EditState | null {
    if (this.state(id) !== "thinking") return null;
    const files = this.q.written.all(id).map((w) => w.file);
    const planned = this.db.transaction(() => {
      if (!files.every((f) => this.planOne(id, f, edit))) return false;
      this.set(id, "applying");
      return true;
    })();
    if (!planned) {
      this.set(id, "conflict");
      return "conflict";
    }
    const did: string[] = [];
    let goal: EditState | null = null;
    for (const file of files) {
      const wrote = this.writeOne(id, file, edit);
      if (wrote === "ok") did.push(file);
      else if (wrote !== "same") goal = wrote;
      if (goal) break;
    }
    if (goal) {
      this.set(id, "reverting", goal, did);
      this.revert(id, goal, did, false);
    } else this.set(id, "done");
    for (const file of files) this.files.removeTmp(this.tmp(id, file, "a"));
    return this.state(id);
  }
  /** did のファイルから、この直しだけを取り除く。あとから入った変更は残す。取り除けなければ、今の中身を残して kept にする */
  private revert(id: string, goal: EditState, did: readonly string[], afterBoot: boolean) {
    let kept = goal === "kept";
    for (const file of did) if (!this.unwriteOne(id, file, afterBoot)) kept = true;
    this.set(id, kept ? "kept" : goal);
    for (const file of did) this.files.removeTmp(this.tmp(id, file, "b"));
  }
  /** あとから別の変更が入っている中身から、自分の分だけを取り除く計画を作る。取り除けなければ false、取り除く物がもう無ければ true */
  private withoutMine(id: string, file: string, current: string | null, w: Written, tmp: string): Written | boolean {
    const without = this.merge(current, w.after, w.before);
    if (without === undefined) return false;
    if (without === current) return true;
    this.files.removeTmp(tmp);
    this.q.plan.run(without, current, id, file);
    return this.row(id, file);
  }
  /** 取り除きを1回試す。済んだら true、取り除けなければ false、もう1回試すなら、次に使う記録 */
  private unwriteTry(id: string, file: string, w: Written, n: number, tmp: string): Written | boolean {
    const current = this.files.read(file);
    if (current === w.before) return true;
    // あとから別の変更が入っていたら、自分の分だけを取り除いた中身を作る
    const now = current === w.after ? w : n > RETRIES ? false : this.withoutMine(id, file, current, w, tmp);
    if (typeof now === "boolean") return now;
    const swapped = swap(this.files, file, now.after, now.before, tmp);
    if (swapped === "no") return now;
    return swapped === "ok";
  }
  /** 1つのファイルから、この直しだけを取り除く。取り除けなければ false（今の中身を残す） */
  private unwriteOne(id: string, file: string, afterBoot: boolean): boolean {
    const tmp = this.tmp(id, file, "b");
    let w: Written | boolean = this.row(id, file);
    if (afterBoot) this.entered(file, w.after, w.before, tmp);
    for (let n = 0; typeof w !== "boolean"; n++) w = this.unwriteTry(id, file, w, n, tmp);
    return w;
  }
  /**
   * 「止めて」「戻す」。考えている途中なら止めるだけ（AIを止めるのは呼ぶ側）。直し終わっていたら、自分の直しだけを戻す。
   * 人の変更と重なって取り除けないときは、何も変えずに kept にする。
   */
  cancel(id: string): EditState | null {
    const state = this.state(id);
    if (state === "thinking") this.set(id, "stopped");
    if (state === "done") {
      const changed = this.q.written.all(id).filter((w) => w.after !== w.before);
      const stuck = changed.some((w) => {
        const current = this.files.read(w.file);
        return current !== w.after && this.merge(current, w.after, w.before) === undefined;
      });
      if (stuck) this.set(id, "kept");
      else {
        const did = changed.map((w) => w.file);
        this.set(id, "reverting", "stopped", did);
        this.revert(id, "stopped", did, false);
      }
    }
    return this.state(id);
  }
}
