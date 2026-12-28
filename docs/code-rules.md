# Onecoat自身のコードの決まり

映すアプリの決まりは `docs/decisions/18-repo-rules.md`。ここは、このリポジトリの中の決まり。もとは骨組みの `reference/skeleton/checks/決まり.md`。

確かめは `vp run --no-bail check` の1つだけ。変わった所だけが動く。全部通るまで直す。検査や決まりのほうを変えて通さない。

| 箱 | 書くこと | 読んでよい箱 |
|---|---|---|
| `contract/` | 送り合う言葉の一覧（正本）。`page.ts` = 画面と本体、`shell.ts` = 本体と外枠。処理は書かない | なし |
| `core/rules/` | 本体の判断。値を受け取り、値を返すだけ。時計・乱数・ファイル・通信・待つ処理を使わない | contract の型 |
| `core/io/` | ファイル、SQLite、AI、Git。子プロセス、待つ、途中で止める、片づける所はEffectで書く。ファイルを書く門と記録の「約束を守る所」は、途中で割り込まれないよう普通の同期のコードにする（15番の実験から） | contract の型、core/rules |
| `core/main.ts` | つなぐだけ | core と contract |
| `src/ui`, `src/app`, `src/data` | ツールの画面。映すアプリと同じ決まり（見た目・処理・通信）。`src/data` だけが本体と外枠に話しかける | src の中と、contract の型 |
| `stage/` | キャンバスの描画。`plan.ts` は計算だけ、`draw.ts` がWebGPU。画面からは `ui/parts/Stage.tsx` だけが使う | なし |
| `mirror/` | 映すアプリのVite+を外から起こす小さなプログラム（`host.mjs`）。相手のリポジトリのNodeで動くので、TypeScriptでもBunでもなく普通のJavaScriptで書く。Vite+は相手の物を読む。Onecoatの部品で使ってよいのは、コードを読むYuku（呼ぶのは `read.mjs` だけ）と、印を足す magic-string だけ。`evidence.mjs` は指紋、`marks.mjs` は行の印。`fixture/` は確かめ用のいちばん小さなアプリ | なし |
| `shell/` (Go) | 窓（メニュー、本体の起こし直し、MyGo標準の更新を含む）、運ぶこと、画像の計算。`carry/` は運ぶだけ、`pixels/` は画像の計算だけ。どちらも窓を知らない | |

- 言葉を変えるときは `contract/` を先に直す。`shell.ts` を直したら `bun checks/gen-go.ts`、外枠の命令（`shell/window.go` の `Core`）を変えたら `bun run checks/bindings.ts` を動かす（`bun checks/…` だと `mygo` が見つからない）。`contract_gen.go` と `src/data/mygo.ts` は手で直さない。
- 判断を足したら `core/rules/*.test.ts` に、画面の決まりを足したら（文は人のOKをもらってから）画面の隣の `.md` に1行と `.browser.test.tsx` に同じ題名のテストを足す。Goの計算と運ぶ所は `_test.go`。
- 判断はGoに書かない。Goに置くのは、窓の操作、運ぶこと、画像の計算だけ。
- `switch` に `default` を書かない。失敗を黙って捨てない。検査を消すコメントを書かない。
- 部品が渡す文はHTMLとして出さない。
- コードを直したら `vp check --fix` で書式をそろえる。Goは `gofmt -w shell`。
- PRを出す前と、版を上げたあとは `vp run --no-cache --no-bail check`（控えを使わず全部動かす）。
- 外から来た言葉が読めなくても、本体は落とさない。記録に残して次を聞く。立ち上げたら前の記録を読み、途中だった仕事は「戻した」にする。
- 画面と本体のやりとりを変えたら、`src/data/world.test.ts`（切れる・落ちる・送り直すを混ぜる）に起きうることを足す。
- 新しい箱（一番上のフォルダー）を足したら、checks/tasks.ts の `whole` に書く。
- 新しい部品は、人の許可をもらってから package.json と `uiParts` に足す。
- 使っていないコード、重なったコード、込み入りすぎた関数は、Fallow が止める（`vp run check` の `fallow`。持ち主の決定 Q34: 最も厳しい設定）。落ちたら `fallow` とだけ打つと、ファイルと行が出る。
  - 設定と例外は `.fallowrc.jsonc` だけに書き、1つずつ理由を添える。コードの中に `fallow-ignore` などのコメントは書かない（検査が止める）。
  - よくある落ち方と直し方: どこからも使っていない `export` → 外す（これから使うつもりの物は、使うPRで書き出す）。テストからしか使っていないファイル → 本当に要るか見る。同じ形のコードが2か所 → 1つにまとめる。道の多すぎる関数（道の数20、読みにくさ15、60行まで）→ 名前のある小さな関数に分ける。
  - `checks/fallow/` は「古い借り」の控え（設定を入れた日に、もうあった指摘）。直したら `bun checks/fallow-baseline.ts` で作り直して減らす。増やさない。mainより増えると落ちる。
  - 新しい入口（外から起こされるファイル）や、新しい箱を足したら、`.fallowrc.jsonc` の `entry` と `boundaries` にも書く。

## 足す決まり（決定から）
- 色、角丸、フォントは `src/ui/design/theme.css`、アイコンの名前と絵の対応は `src/ui/design/icons.ts`。画面には名前だけを書く（23番）。
- UI SDKを呼ぶのは `src/ui/parts` だけ（7番、20番）。
- Yukuを呼ぶのは1ファイルだけ。Claude CodeとCodexを呼ぶのも、それぞれ1ファイルだけ（20番、21番）。
- ファイルを書く門は1つ。前の中身を記録してから書き、読んだ時と違っていたら、最新の中身に当て直す（14番、15番）。
- 画面を見せる所では「直した」「直していない」「戻した」の3つの言葉にそろえ、理由を添える（15番）。
- 「Reactへの対応は、製品化が見えるまで作らない。その代わり、土台にSolid固有のものを入れない決まりにする」（設計メモのまま）。土台は、映す相手を知っている所（本体、外枠、描画、行の印の受け渡し）。Solid用の印付けのように避けられない所は、1か所にまとめて差し替えられる形にする（ファイル名に solid と付けるのは案）。
- 画面の文は日本語と英語。画面ごとの `.text.ts` に置く（18番）。
- `reference/` は確かめの対象から外す。直す場所は `reference/README.md` の「骨組みを置いたら最初に直す所」。`reference/` から直接読み込まない。
- 許可された部品を `core/io` で使うときは、`checks/place-rules.mjs` の許す一覧にその名前だけを足す。
- もとの `reference/skeleton/checks/決まり.md` は写さない。正本はこの文書だけ。
