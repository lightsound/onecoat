> **これは実験の記録。決まりではない。** 途中で取り下げた案、古いおすすめ、「未決定」の文が残っている。決まりは `docs/decisions/`。食い違うときは決まりが正しい。
> 使い方と直す所は `reference/README.md`。文の中のフォルダー名（`/mnt/project-files/…`、`/tmp/…`、`review/` など）は実験した場所の物で、ここには無い物がある。

# Convex・Supabase・SpacetimeDB でも10番の形が成り立つか（2026-12-24）

**結論: 成り立つ。** 値を替える・書き込みを止める部分は共通で、サービスごとに小さな「つなぎ」（ツールの中だけに置く）が1つ要る。アプリには私たちのSDKを入れない。
Linux、**作り物の本番**で確認。通信する側は公式の部品（convex 1.52.0 / @supabase/supabase-js 2.121.0 / spacetimedb 2.19.0）をそのまま使った。本物のサーバーでは未確認（配布元がGitHubの実行ファイルなので、動かす前に利用者の許可が要る）。

| | つなぎの大きさ（共通部分 2.2KB は別） | 書き込みの止め方 | 注意 |
|---|---|---|---|
| Convex | 4.8KB | mutation と action を送らない。query は書き込めない（公式の説明） | 型は convex/_generated/api から読めるので、読むものの一覧 app/api.ts が要らない |
| Supabase | 5.8KB | GET だけ通す。rpc も GET に変える（PostgREST が読み取り専用で実行する、公式の説明） | 部分一致・or・全文検索は通さない。Storage・Functions・ログインも止める |
| SpacetimeDB | 8.4KB | SELECT の購読だけ通し、reducer と procedure を送らない | **つなぐだけで clientConnected という処理が本番で動き、「オンライン」などを書き込むアプリがある**（公式の見本がそう）。通信の型が部品の外に公開されておらず、ソースから写した |

- 試験: `test/convex.mjs` 16、`test/supabase.mjs` 15、`test/spacetime.mjs` 15 項目が合格（見本の表示の行は数えない）。氏名とメール300個の漏れ0（作り物の本番・決めた書き方だけ）。
- 画面のコードを変えずに 見本 → Convex → Supabase → SpacetimeDB を切り替え、本番の変化もその場で映る（`test/windows.mjs` 7項目、Solid 2.0.6）。
- 途中で見つけた穴: 番号だけのidも替えると別の番号とぶつかり、200件のうち一部が消えた → 名前が id で終わる番号はそのまま見せる。会員番号など番号自体を隠したい列は指定が要る。**前からある entry.mjs / mask3.mjs（普通のHTTP）には、この直しをまだ入れていない。**
- Solid: spacetimedb 付属の Solid 用部品も convex-solidjs 0.0.3 も Solid 1 用（peer が ^1.6.0）。Solid 2.0 では窓口に小さな受け渡し（`app/live.ts`、10行ほど）を置けば足りた。
- 未確認: 本物のサーバー、Clerkなどのログイン、Convexのページ送り・ファイルのURL・コンポーネント、SpacetimeDBのview・v3のみのサーバー、SpacetimeDBのHTTPの読み取りでも clientConnected が動くか（説明は「HTTP call」も含むと書くが、1.3.0のソースのSQLの入口には見当たらない）。

動かし方: `npm i convex@1.52.0 spacetimedb@2.19.0 @supabase/supabase-js@2.121.0 ws solid-js@2.0.6 typescript@7.1.2 --legacy-peer-deps`、`cp -r node_modules/spacetimedb/src stdb`、`node --experimental-transform-types test/convex.mjs`（windows だけ `--conditions=browser` も付ける）。

出典: https://docs.convex.dev/api/interfaces/server.GenericQueryCtx , https://docs.postgrest.org/en/v12/references/transactions.html , https://spacetimedb.com/docs/functions/reducers/lifecycle , https://spacetimedb.com/docs/tutorials/chat-app/
