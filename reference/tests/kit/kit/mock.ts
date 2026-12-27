// 見本のサーバーの形。
type Fn = (...a: any[]) => Promise<any>; type Tail<F> = F extends (...a: infer A) => Promise<infer R> ? [A, R] : never;
type Read<Db, F> = (db: Db, ...a: Tail<F>[0]) => Tail<F>[1];
/** 答えの名前ごとに、サーバーの中がどう変わり、何が返るか。1つ目がふつうの成り行き */ type Act<Db, F> = Record<string, Read<Db, F>>;
export type Mock = { id: string; start: () => any; read: Record<string, any>; act: Record<string, Record<string, any>>; events: Record<string, { label: string; run: (db: any, id: string) => boolean }> };
export const mock = <Api extends { [K in keyof Api]: Fn }>() => <Db, const R extends keyof Api & string>(m: {
  /** 地図を作るときに使う1件のid。一覧の1つ目に出し、まだ何も始まっていない状態にする */ id: string; /** サーバーの中のデータ（JSONにできる値だけ） */ start: () => Db;
  /** 読むだけの関数 */ read: { [K in R]: Read<Db, Api[K]> }; /** 変える関数 */ act: { [K in Exclude<keyof Api & string, R>]: Act<Db, Api[K]> };
  /** 画面の外で起きること（時間、ほかの人）。いま起きうるなら db を変えて true、起きないなら false */ events: Record<string, { label: string; run: (db: Db, id: string) => boolean }>;
}) => m;
