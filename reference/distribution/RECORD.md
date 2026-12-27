> **これは実験の記録。決まりではない。** 途中で取り下げた案、古いおすすめ、「未決定」の文が残っている。決まりは `docs/decisions/`。食い違うときは決まりが正しい。
> 使い方と直す所は `reference/README.md`。文の中のフォルダー名（`/mnt/project-files/…`、`/tmp/…`、`review/` など）は実験した場所の物で、ここには無い物がある。

# 12番 配布の確認（2026-12-24）
環境: Linux x64 (Ubuntu 24.04, WebKitGTK 2.52.6)。MyGo v1.0.0-beta.15（2026-12-22公開）、Go 1.27.5、Bun 1.5.0、effect 4.2.1、Vite+ 1.11.1、rcodesign 0.29.0。**Macでは何も動かしていない。** 作ったのは使い捨ての確認用アプリ（source/）。

## おすすめ（2026-12-24 この形で決定）
直接ダウンロード＋MyGo標準の自動更新。自分用の段階から同じ仕組みを使い、製品にするときにAppleの署名と公証を足す。App Storeは使わない。Homebrewは製品化のあとに入口として足せる。

## 1 まとめ方（実際に作った）
- `resources/<OS-CPU>/bin/core` にBunの本体、`resources/host.mjs` にVite+を起動する小さなファイル、画面はGoの実行ファイルに埋め込み。MyGoが1つのアプリにまとめ、中の実行ファイルも署名する（docs/distribution.md「Helper executables」）
- 外枠が本体を起動し、アドレスを標準出力で受け取る。起動 0.12〜0.31秒。外枠を強制終了しても本体は残らない（1.2秒後に終了。標準入力が閉じたら終わる作り）
- 大きさ: 本体 AOT 83MB（--trimで70MB）/ ふつうのBun 162MB（Linux）、Mac arm64のふつうのBun 140MB。ダウンロードは Linux AOT 45MB、Mac ふつうのBun 75MB
- **Nodeは同梱しない。** Vite+は対象リポジトリのNodeで動かす（Vite+ 1.12.0は Node 22.18以上などを要求し、`vp env` がNodeを入れて管理する）。TypeScriptの型読みも、非同期版ならBunで動く（data-checkの結果）
- ふつうのBunを同梱すると `BUN_BE_BUN=1` でVite+も動いた（Nodeなし）。AOT版にはBunのコマンドがなく、できない

## 2 渡し方
| 方法 | 自分だけ | 製品 | 理由 |
|---|---|---|---|
| 直接ダウンロード＋アプリ内更新 | ◎ | ◎ | MyGoの標準機能 |
| Homebrew cask | △ | ○（追加の入口） | 公式の一覧はGatekeeperを通らないものを2026年9月に無効化する予定と発表（brew.sh 5.0.0, 6.0.0）。自前のtapは6.0から利用者が信頼の操作をする |
| npm / bunx | × | × | ウィンドウのあるMacアプリに合わない（私の判断）。後からコマンドの入口として足すのは可 |
| Mac App Store | × | × | 下記 |

App Storeが合わない理由（App Review Guidelines 2.4.5, 2.5.2）: サンドボックス必須、子プロセスも同じ制限を受け継ぐ（Apple DTS, forums/thread/123873）ので、利用者のリポジトリ・Vite+・Claude Codeを自由に動かせない。自前の更新も禁止。MyGoのApp Store用ビルドはWebKitの非公開機能を外すので、決定済みのサイト分離も使えない見込み。

## 3 署名と公証
- 自分のMacだけ: Appleの登録は不要。MyGoの `install.sh`（1行のコマンド）はcurlで取るので「ダウンロードしたアプリ」の印が付かず、警告なしで開くとMyGoの文書にある。zipで渡すと「システム設定 → このまま開く」が要る（support.apple.com/102445）
- 人に渡す: Apple Developer Program（年99ドル）、Developer ID証明書、hardened runtime（守りを強めた動作モード）、公証。会員が切れても配った版は開けるが、証明書が切れると更新を署名できない。証明書を取り消されると、入れた版も開かなくなる（developer.apple.com/support/developer-id）
- 個人で登録すると本名、法人はD-U-N-S番号と法人のサイトが要る（help/account/membership/program-enrollment）
- ふつうのBunは `allow-jit` の許可が要る（Bunの文書）。`macos.helperEntitlements` で本体だけに付けられる。Linuxからrcodesignで、アプリと本体の両方にhardened runtime、本体にJITの許可が入ることを確認。AOTは「JITなし」なので不要の見込み（未確認）
- 署名用の鍵は2つ: Appleの証明書と、MyGoの更新用の鍵（`mygo keygen`）。**更新用の鍵をなくすと、入っているアプリに更新を届けられない**

## 4 自動更新（実際に動かした。Linux）
- 1.0.0 → 2.0.0 に自分で更新して開き直した。記録（SQLite）は残った
- 起動に失敗する 3.0.0 を配ると、次に開いたとき 2.0.0 に自動で戻り、3.0.0 は二度と勧めない
- 差分だけの更新: 本体の1行を直した版で 0.19MB（全部だと45MB）
- 確認用に、更新の置き場所だけ手元のフォルダーに替えた。署名の検査は本物
- **戻らない場合**: 起動はするが使うと壊れている版。前の版へ下げる機能はないので、直した新しい番号を出す。記録の形を変える版では、更新前にSQLiteの控えを取る必要がある（自作）
- 他の選択肢: Sparkle（Mac専用。Windows/Linuxで別の仕組みが要る）、Homebrewまかせ（更新は利用者のコマンド操作になる。前の版への自動の戻りは調べていない）
- 置き場所: `updates.github` は公開リポジトリだけ。非公開なら S3/R2 か、`SetSource` でトークンを付ける

## 5 最初に開いたとき
- Finderから開くと、アプリはターミナルのPATHを知らない。ログインシェルに聞くと claude / node / vp を見つけられた（Linuxのbash。Macのzshは未確認）
- 足りないときは勝手に入れず、何が足りないかと公式の入れ方を画面に出す。古いときは更新を促す。Claude CodeかCodexの片方があれば使える
- 規約（2026-12-24に読んだ Claude Code の Legal and compliance）: 製品で動かす・入れておくには商用規約への同意、無改造、ログイン方法を制限しない、利用者自身の契約で払う、名前やロゴを製品名に使わない。→ **同梱しない**。製品化の前に、試作でAPIキーを外している点を直す
- Codex: app-serverの文書は「自分の製品に組み込むとき」の入口と説明し、企業向けはOpenAIへの連絡を求める。有料製品で利用者のChatGPTプランを使ってよいかは、読んだページでは確認できなかった → 製品化の前にOpenAIへ確認

## 6 Windows / Linux
- AOTはほかのOS向けに作れない（Bun 1.5の文書と実際のエラー）。ただしMacの署名・公証・dmgもMacが要るので、もともとOSごとに作る形になる。MyGoの文書のGitHub Actionsの手順（OSごとの機械で同時に作る）にBunの本体作りを足せばぶつからない
- ふつうのBunなら、LinuxからMac・Windows用を作れた
- GitHub Actionsの費用: Macは1分0.062ドル、公開リポジトリは無料（docs.github.com, 2026-12-23取得）
- 確認用アプリのWindows x64版（ふつうのBun同梱）は、Linuxからインストーラー62MBまで作れた。Windowsで開くのは未確認。インストーラー作りは約2分

## Macで未確認
AOTの本体がMacで動くか、署名後も動くか / install.shで警告なしに開くか / Macでの更新と戻り / zshでの検出 / 公証（Appleの登録が要る）/ Apple証明書なしのまま更新したとき、フォルダーへの許可を毎回聞かれないか（聞かれる可能性あり、推測）
