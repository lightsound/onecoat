> **これは実験の記録。決まりではない。** 途中で取り下げた案、古いおすすめ、「未決定」の文が残っている。決まりは `docs/decisions/`。食い違うときは決まりが正しい。
> 使い方と直す所は `reference/README.md`。文の中のフォルダー名（`/mnt/project-files/…`、`/tmp/…`、`review/` など）は実験した場所の物で、ここには無い物がある。

# キャンバスの確認 5（使い捨て）
本物のSolidJS 2.0の画面300枚を撮って画像にし、次を1回で測るMacアプリ（Apple Silicon専用）。技術の選び方は計測用の仮のもの。
- `CanvasCheck5.zip` … 完成品（公証なし。Macでは未検証）
- `app/studio.go` 撮影（キャンバスの後ろに置く窓。止まったら作り直してやり直す）、`app/factory.go` と `blood/factory.blood` 同じ手順の縮小とBC1圧縮、`app/graph.go` 部品と画面のつながり、`app/run.go` 計測の順番と結果、`app/web/canvas.html` 枠の使い回しと止まる場所の予測、`app/web/core.js` WebGPU（だめならWebGL）
- `screens/` 12種類の画面、`mygo.patch` MyGo beta.15への変更（サイト分離、画素のまま撮る）、`build.sh` 作り方
- Linuxで一部だけ試す: `CHECK_AUTO=1 CHECK_ONLY=shoot,blood,swap,gesture,change`（g-new / g-pool / g-ahead も可）
- 4との違い: 1枚が止まっても、窓を作り直して3回まで試し、だめなら代わりの絵を入れて先へ進む（撮影を待つ上限は10秒→20秒）。撮影は隠した窓ではなく、キャンバスの後ろに表示した窓で行う。最後に4と同じ隠した窓でも撮り、どちらで止まるかを比べる。止まった撮影の記録は `app/trouble.go`
- 撮影が止まったときだけ、macOSの記録（`/usr/bin/log show`）から、このアプリの3つのプロセスについてWebKitが書いた行を読み、最大8行を結果の文章に入れる。外へは送らない
- わざと止めて試す: `CHECK_HANG="snap:35,render:60,snap:100!"`（!は何度でも止まる、snap:allは全部）、`CHECK_LIMIT=0.2`（待つ時間を短く）、`CHECK_STUCK=20`（1つの段階の上限）、`CHECK_HIDE=1`（Linuxでも隠した窓を試す）
