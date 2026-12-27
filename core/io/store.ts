import { Database } from "bun:sqlite";
import { Context, Effect, Layer } from "effect";
import type { Run } from "../../contract/page";
export class Store extends Context.Service<
  Store,
  {
    readonly load: Effect.Effect<ReadonlyMap<string, { v: number; run: Run }>>;
    /** 書けたら null、書けなければ理由。約束を守る所なので、待たずにその場で書く（15番） */
    readonly save: (v: number, run: Run) => string | null;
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
      const q = db.query("insert or replace into run values(?,?,?)");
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
