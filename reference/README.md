# 試作のコード

実験で作ったコードの写し。**このフォルダーの中は直さない（AIには編集を止めてある）。ここから直接読み込まない。** 使うときは、下の「直す所」を直しながら、決まりに合う形で新しい場所に書く。
実験用なので、1行が長く、名前が短く、住所が固定（`/tmp/…`）の物が多い。そのままでは動かない物がある。ほとんどLinuxで動かした物。

印の意味: **土台** = 写して名前を変えて始める / **移す** = 中身の考えと順番を使い、書き直す / **手本** = 形だけ見る

| 場所 | 何 | 印 | 決定 | 段階 |
|---|---|---|---|---|
| `skeleton/` | Onecoat自身の骨組み。画面、本体、外枠、言葉、検査 | 土台 | 22 | 1 |
| `mygo/mygo.patch` | MyGo v1.0.0-beta.15 の改造（サイト分離、画素のまま撮る） | 土台 | 2 | 1 |
| `canvas/` | 移動、拡大、撮影、枠の使い回し、見た目の比べ方。**Macで動いた** | 移す | 2、11 | 1、2、5 |
| `messaging/kernel-a/` | 本体の中心。書く門、記録、落ちたあとの片づけ、「戻す」を新しい直しとして行う形 | 移す | 15、5 | 3 |
| `messaging/kernel-b/` | 同じ中心の別の形。直しを、書く瞬間の最新の中身に何度でも当て直す | 移す | 15 | 3 |
| `messaging/shell/box-and-stop.go.txt` | 外枠: 画面ごとの箱、0.3秒で落として起こし直す | 移す | 15 | 3 |
| `messaging/wired/` | 本物のViteと窓までつないだ形。指紋（`vite/evidence.ts`）、秘密の住所、番人 | 移す | 3、15 | 2、3 |
| `git/host3.mjs`、`port.mjs` | 案ごとの写しと、案ごとのVite+ | 移す | 14 | 4 |
| `git/put.ts` | 選んだ案を手元へ書く、戻す | 移す | 14 | 4 |
| `git/final2.mjs`、`git.sh`、`query.graphql`、`must-pass.md` | 通しの試験、GitHubへの聞き方、通す場面 | 手本 | 14 | 1、7 |
| `ai-connect/` | Claude Codeを裏で1回動かす。Codexの試し | 移す | 4 | 3 |
| `ai-edit/` | 全部の行の名札と、命令を当てる所。頼む文 | 移す | 13 | 3 |
| `ai-context/` | 見せる物の組み立てと、頼む文の例 | 移す | 19 | 3、4 |
| `code-reading/` | Yukuでの名札、処理の差、使用数、行の印、書きかけ | 移す | 21、11 | 2、3 |
| `app-template/` | 3つのフォルダーの見本アプリ（小さなトーナメント表）と検査、AIに渡す決まりの文 | 移す | 18、16 | 2、4 |
| `parts/` | 日付、並べ替え、お知らせ、表の拡大、入力の道具 | 移す | 23、7 | 4 |
| `design-swap/` | デザインの2ファイルを替えると全体が替わる形 | 移す | 23 | 4 |
| `animation/` | 並べ替えの動き `glide.ts`、撮影用の時計 `clock.js` | 移す | 8 | 4、5 |
| `mock-and-live/` | 窓口の切り替え、値の替え方、状態の自動作成、3つのサービスのつなぎ | 移す | 10 | 5、6 |
| `tests/` | 押せるか・崩れ、動きの変化、本体の順番のテスト、自動で押す道具 | 移す | 11、9 | 3、5 |
| `spec/` | 文とテストのずれに気づく道具 | 手本 | 17 | 5 |
| `parts-guard/` | 勝手に足された部品に気づく検査と番人 | 移す | 20 | 1 |
| `distribution/` | まとめ方、更新、署名の試し | 手本 | 12 | 8 |
| `onlook/`、`navigation/` | 記録だけ（コードはない） | 手本 | 4、9、11、14 | |

各フォルダーの `RECORD.md` は実験の記録。数字と、どんな場面で壊れたかを知りたいときだけ読む。

## 骨組みと部品の検査で、引き継ぎのときに直した所
`skeleton/` と `parts-guard/` だけは、写しの中を直してある。2026年12月25日に、この一式から組み立て、部品を入れて、Linuxで動かした。

| 確かめ | Linuxの結果 |
|---|---|
| 言葉のずれ、つなぎ目、仕様、書式と検査、型（3つ）、本体のテスト、Goの検査とテスト | 通った |
| 本物の窓で「頼む → 返事 → 戻す → 開き直す」（`whole`） | 通った |
| 画面のテスト（`test:page`） | **動かしていない**。Chromiumが要る |
| 部品の検査（`parts-check.ts`、本物のYuku） | 変えない、部品だけ、混ざった、書いていない部品、の4つで正しい答え |
| 番人（`guard.ts`、本物のBun） | 許可のない部品を止め、`PARTS_OK` で許した物は入った |

Macでは1つも動かしていない。Linuxの窓にはGPUが無いので、描いたのは代わりの描き方だけ。

動かして分かり、直した所:
- **`components.json` を足した。** `@shadcn/lint` は、決めた色のファイルをここで見る。`lint.ts` の `settings` に書いても読まない。無いと、リポジトリの中で色が一番多いCSS（`reference/parts/theme.css`）を勝手に選び、正しい画面が5か所エラーになった。色の置き場所を変えたら（下の8）、ここも直す。
- **`package.json` と `bun.lock` に、`@ui-sdk/core` と `yuku` を足した。** 無いと、部品の検査が必ず止める。
- `lint.ts`、`guard.ts`、`parts-check.ts` の書式を直した。置くだけで、書式の確かめを通る。

前に直した所:
- `reference/` と、段階2で置く `samples/` を確かめから外した（`specs.ts`、`lint.ts`、書式、`parts-check.ts`）。`test:core` の道に `./` を付けた。
- 名前を `onecoat` に替えた。`go.mod` は `./.mygo-src` を見る（Q5）。
- 記録は、環境変数 `STORE` があればそこ、なければ `~/Library/Application Support/Onecoat/store.db`。窓を通す確かめ（`whole.ts`）は、毎回新しい一時の場所を渡す。
- フォルダーの場所に空白や日本語があっても動く書き方にした。
- Chromiumは、環境変数 `CHROMIUM` がなければPlaywrightの物を使う。`--no-sandbox` はLinuxだけ。
- `parts-check.ts`: `src/tsconfig.json` の別名も読む。文書だけの変更は「混ざっている」と数えない。答えの2（許可が要る）は失敗ではないので、`vp run check` に入れるときは、止めずに文を出す形にする。
- `guard.ts`: 人がOKした部品だけ、持ち主が `! PARTS_OK=名前@版 bun add …` の形で入れられる。新しい部品が中で使う物も、全部並べる（Yukuなら、Mac用やWindows用の部品まで7つ。止めたときの文に、要る名前が全部出る）。ほかの部品の中で使われていて、もう `bun.lock` にある物は、番人は止めない。それは `parts-check.ts` が「新しい部品」として知らせるので、両方要る。

## 骨組みを置いたら最初に直す所（段階1）
骨組みは一度もMacで動かしていない。**ここに書いた直しは、検査をゆるめることではない。**
- **描き方の逃げ道**: 下の1。直したあと、`Desk.browser.test.tsx` が描いた絵を読めるかも見る。
- **本体の場所**: `shell/main.go` は本体の場所を環境変数 `CORE` でもらい、`bun` で動かす。アプリに包むときは「`CORE` があればそれ、なければアプリの中」にする（`whole.ts` は `CORE` を渡し続ける）。
- **番人は最後**: `guard.ts` は、mainの控えにない部品を全部止める。最初の部品のPRがmainに入ってから、`bunfig.toml` と一緒に別のPRで入れる。
- **事前コンパイルの命令**は、記録に残っていない。Bun 1.5の文書で確かめ、`docs/versions.md` に書く。
- `RECORD.md`、`checks/決まり.md`、`.gitignore` は写さない。

## 今の決まりと違う所（写すときに必ず直す）
1. **骨組みの描き方の逃げ道**: `skeleton/stage/draw.ts` は、WebGPUがないとCanvas 2Dで描く。決まりはWebGL。手本は `canvas/check6-app/web/core.js`。WebGPU用に一度使った canvas ではWebGLを始められないので、作り直す。どちらもだめなら、描けないと画面に出す。
2. **骨組みに無い決まり**: 0.3秒で落として起こし直す / 画面ごとの箱（今は `carry/core.go` が画面へ送り終わるのを待つ）/ ファイルを書く門 / Viteへの知らせ / 映ったの確かめ。`core/io/ai.ts` は代役のAI。
3. **骨組みにサイト分離が入っていない**: 改造したMyGoを使っても、窓を作るときに `SiteIsolation: true` を渡さないと効かない。骨組みの `shell/main.go` は渡していない。
4. **骨組みの名前**: Onecoat に替えてある。更新用の名前（`dev.local.onecoat`）は仮。
5. **本体の中心が2つある**: `kernel-a` は「戻す」が別の直しとして残り、ぶつかったら何も変えない。`kernel-b` は当て直しに強い。どちらも決まり1（最新に当てる）を満たす試作だが、1つにまとめて通したことはない。`messaging/wired/core/` の中心は1つ前の版で、最新に当てる決まりが入っていない。**写すのは wired の中心ではなく a か b。** 順番を混ぜるテスト（`sim.ts`）を先に移し、それを通しながら書く。**`tests/core/` はさらに古い形**で、考えている間に変わったら断って頼み直すのを正解にしている。場面の一覧だけを使い、正解は15番（最新に当てる）で書き直す。`kernel-a/merge.ts` と `kernel-b/real.ts` は決まった住所 `/tmp/w/rev/…` を使うので、`os.tmpdir()` に替えてから動かす。
6. **書く所が2つある**: `git/put.ts` は記録をJSONファイルに残し、Linuxの命令を使う。15番の本体の門とSQLiteに1つにまとめ、Macは `renamex_np`。
7. **古い読み取り**: `ai-edit/el.mjs` と `ai-context/ctx.mjs` は、古いTypeScriptの読み取りに頼る。TypeScript 7.1では動かない。`code-reading/names-yuku.mjs` に替える。`names-yuku.mjs` は要素だけなので、`nm.mjs` の「全部の行に名札、近くに同じ言葉があれば1文字足す」を合わせる。
8. **色とアイコンの置き場所**: `skeleton/`、`app-template/`、`parts/` は `ui/theme.css`。決まりは `ui/design/theme.css` と `ui/design/icons.ts`（`design-swap/src/ui/design/`）。検査（`lint.ts`、`class-rules.mjs`、`ui-rules.mjs` の置き場所の一覧、`lint.json`）と `src/main.tsx` と `components.json` も直す。`icon-*` を許す1行も足す。
9. **アイコンの部品**: 正しいのは `design-swap/src/ui/parts/Icon.tsx`。`parts/parts/Icon.tsx` は1つ前の形。`Notices.tsx`、`DateField.tsx`、`SortList.tsx`、`ScrollZoom.tsx` は絵の名前（`icon-[lucide--…]`）を、`SelectField.tsx` は絵そのものを直に書いている。どれも `<Icon name="…" />` に替えないと、デザインを替えても絵が替わらない。
10. **画面が直接UI SDKを呼ぶ**: `app-template/src/ui/screens/Tournament/ReportDialog.tsx`。`ui/parts/` の部品で包む。検査も `ui/parts` だけに絞る。
11. **番号だけのid**: `mock-and-live/tool/entry.mjs` と `mask3.mjs` は番号も替える。決まりは「番号だけのidは替えない」。`services/tool/` の側は直してある。
12. **頼む文の置き場所**: `ai-context/` は `ui/screens/…`、`@ui`、`名前.data.ts` で書いてある。今の決まりの置き場所（18番）に直す。
13. **検査の古い版**: 記録に出てくる `better/logic.mjs` ではなく `code-reading/logic-yuku.mjs` を使う。
14. **AIのログイン**: `ai-connect/claude.mjs` はAPIキーを外してサブスクで動かす。自分用はこれでよい。製品にする前に、規約に合う形へ直す（4番）。
15. **見本アプリはそのままでは動かない**: `app-template/` には package.json と Vite+ の設定が入っていない（中身のないひな形は、まだ作ったことがない）。`skeleton/` の設定を手本に足す。
16. **見本アプリの表と色**: `BracketBoard.tsx` は自作のドラッグと±ボタンで動かす。決まりはブラウザの普通のスクロール（23番）。`parts/parts/ScrollZoom.tsx` に替える。`Button.tsx`、`Badge.tsx`、`MatchBox.tsx` は条件つきでclassを足している（6番で禁止）。`parts/parts/Button.tsx` の `data-variant` の形に直す。画面本体に書いた色や枠は部品へ移す。
17. **一時ファイルの場所**: `messaging/kernel-a`、`kernel-b`、`wired/core` の `realfs.ts` は、相手の `.git/tool-tmp` に書く。14番の「手元の.gitは変えない」に反する。同じディスクの、`.git` でもなく、Viteの見張りにも入らない場所に移す。
18. **日本語の文字化け**: `messaging/kernel-a/core.ts` と `wired/core/` は、届いた物を `rest += d` でつなぐので、1文字の途中で切れると化ける。`setEncoding("utf8")` を付けるか、骨組みの読み方にする。
19. **Yukuではない読み取り**: `code-reading/plug.mjs`（Vite+に入っているOxcを受け取る形）、`design-swap/use.mjs`（`oxc-parser`）、`mock-and-live/tool/entry.mjs`（viteの `parseSync`）、`tests/change/cov.mjs`（古いTypeScript）。21番の決まりはYukuで、呼ぶのは1ファイル。`oxc-parser` を部品として足さない。
20. **状態の自動作成**: `mock-and-live/tool/states.ts` は、今の「届くのを待つ値」の形（`Arrival`。18番）を読めない。`is` で分かれる形を読んで、読込中、失敗、見つからない、届いた、途中で切れた、を作るように直す。
21. **窓口の置き場所**: `mock-and-live/tool/entry.mjs` と `git/port.mjs` は `app/data.ts`、`app/actions.ts` を差し替える。今は `src/data/` の下の読む関数と書く関数（18番）。**1つも差し替わらなかったら、画面を出さずに止める**（そのままだと本物のデータの関数が動く）。
22. **案の写しの守り**: `git/host3.mjs` は決まった番号の口で開き、秘密の名前がない。`messaging/wired/vite/guard.ts` を合わせる。Gitが無視する小さなファイル（`.env` など）も写すので、鍵の入ったファイルは写さず、要るなら人に聞く。
23. **`SiteIsolation`** は窓ではなく、ページの設定（`PageOptions`）の欄。

## 写しに入っていない物
試作が読み込むのに、ここに無い物。**想像で埋めたり、別の部品を入れたりしない。** 要るときは、決まりに合う形で作る。
| 読み込む側 | 無い物 | どうするか |
|---|---|---|
| `mock-and-live/services/tool/spacetime.mjs`、`fake/spacetime.mjs` | `stdb/` | 部品 `spacetimedb`（2.19.0）の中の `src` を写した物。段階6で部品の許可をもらってから、同じ形にする |
| `mock-and-live/services/ws.mjs` | `ws` の部品 | 同じく段階6 |
| `mock-and-live/tool/plugin.mjs` | `mask.mjs` | 古い版。使うのは `CSP` の1行だけで、値を替える所は `mask3.mjs` を直して使う |
| `ai-context/ctx.mjs` | `nm.mjs`、`nm.md`（決まった住所） | `ai-edit/` にある |
| `ai-edit/safety.mjs`、`pairs.mjs` | `apply.mjs`、`grade.mjs`、`mk.mjs`、`ck.mjs` | 形式を比べた実験の採点係。写さない。読むだけ |
| `parts/` | `types`、`Alert`、`Title` | 小さな部品。作り直す |
| `tests/browser/` | `ui.css`、`fast.ts`、`wk.mjs` | 実験の題材と、Linuxで窓を開く道具。Macでは作り直す |

## 使わないほうがよい所
- `git/query.graphql` の `mutation Auto`（GitHubの自動マージ。14番で使わない）と、`distribution/core/core.ts` の `Bun.serve`（連絡用の口。15番で開けない）。
- `messaging/RECORD.md` の後半の「最初の案」（WebSocketの玄関）、`navigation/RECORD.md` の最後の節より前、`ai-edit/RECORD.md` の「最初のおすすめ（行番号の形）」、`mock-and-live/RECORD.md` の「以下は最初の版」、`git/RECORD.md` の「途中の記録」。どれも後で替わった。
- `design-swap/designs/` の見た目は、切り替えの試しのための物。cobracketの見た目の候補ではない。
