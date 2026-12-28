import { Database } from "bun:sqlite";
import { Context, Effect, Layer } from "effect";
import type { Run } from "../../contract/page";
import type { Note, Noted } from "../rules/notes";
export class Store extends Context.Service<
  Store,
  {
    readonly load: Effect.Effect<ReadonlyMap<string, { v: number; run: Run }>>;
    /** 書けたら null、書けなければ理由。約束を守る所なので、待たずにその場で書く（15番） */
    readonly save: (v: number, run: Run) => string | null;
    /** 直しの記録を1行足す（19番）。at は今の時刻。書けなくても、直しは止めない（外枠の記録に理由を出す） */
    readonly note: (id: string, at: string, note: Note) => void;
    /** file を見せてAIに頼んだ頼みの番号。新しい順に most 件まで（19番の「その場所の最近の記録」） */
    readonly askedAt: (file: string, most: number) => readonly string[];
  }
>()("Store") {}
export const layer = (file: string) =>
  Layer.effect(
    Store,
    Effect.gen(function* () {
      const db = yield* Effect.acquireRelease(
        Effect.sync(() => new Database(file)),
        (d) => Effect.sync(() => d.close()),
      );
      db.run("pragma journal_mode=wal");
      db.run("pragma busy_timeout=250");
      db.run("create table if not exists run(id text primary key, v int, body text)");
      db.run("create table if not exists note(n integer primary key autoincrement, at text, id text, body text)");
      const q = db.query("insert or replace into run values(?,?,?)");
      const noteIn = db.query("insert into note(at, id, body) values(?,?,?)");
      const askedAt = db.query<{ id: string }, [string, number]>(
        "select id from note where json_extract(body,'$.is')='ai' and exists(select 1 from json_each(body,'$.shown') where value=?1) group by id order by max(n) desc limit ?2",
      );
      return {
        load: Effect.sync(
          () =>
            new Map(
              db
                .query<{ id: string; v: number; body: string }, []>("select * from run order by v")
                .all()
                .map((r) => [r.id, { v: r.v, run: JSON.parse(r.body) as Run }]),
            ),
        ),
        askedAt: (file, most) => {
          try {
            return askedAt.all(file, most).map((r) => r.id);
          } catch (why) {
            console.error("前の頼みを読めない", file, String(why));
            return [];
          }
        },
        note: (id, at, note) => {
          try {
            noteIn.run(at, id, JSON.stringify(note));
          } catch (why) {
            console.error("直しの記録を書けない", id, String(why));
          }
        },
        save: (v, run) => {
          try {
            q.run(run.id, v, JSON.stringify(run));
            return null;
          } catch (why) {
            return String(why);
          }
        },
      };
    }),
  );
/** 記録のファイルから、直しの記録を古い順に全部読む（読むだけ。本体が動いていても読める） */
export function readNotes(file: string): Noted[] {
  const db = new Database(file, { readonly: true });
  try {
    return db
      .query<{ at: string; id: string; body: string }, []>("select at, id, body from note order by n")
      .all()
      .map((r) => ({ at: r.at, id: r.id, note: JSON.parse(r.body) as Note }));
  } finally {
    db.close();
  }
}
