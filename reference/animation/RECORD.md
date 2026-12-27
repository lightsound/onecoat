> **これは実験の記録。決まりではない。** 途中で取り下げた案、古いおすすめ、「未決定」の文が残っている。決まりは `docs/decisions/`。食い違うときは決まりが正しい。
> 使い方と直す所は `reference/README.md`。文の中のフォルダー名（`/mnt/project-files/…`、`/tmp/…`、`review/` など）は実験した場所の物で、ここには無い物がある。

# 8 アニメーションの比較（2026-12-23）
環境: Linux の WebKitGTK 2.52.6、GPUなし。solid-js 2.0.6 / Tailwind 4.3.5 / @ui-sdk/solid 0.1.0-beta.26 / motion 15.0.3 / gsap 3.15.1 / animejs 5.1.0 / @formkit/auto-animate 0.11.0。Macでは未計測。

## AIに同じ5部品を書かせた結果（Opus 5.6、各2回、一発）
| | CSS中心 | Motion中心 |
|---|---|---|
| 書いた量（トークン） | 3,334 / 3,059 | 3,908 / 4,032 |
| うち曲の一覧（並べ替え） | 233 / 290 | 722 / 774 |
| 渡す説明 | 1,534 | 1,605 |
| メニューの閉じる動き | 2回とも見えた | 2回とも見えずに消えた |
| 足す重さ（gzip、最小化あり） | 0.7KB（glide.ts） | 41.4KB（animate + animateLayout） |
CSS中心はほかに共通の道具 glide.ts（34行、749トークン）が1つ要る（人が渡した前提）。
閉じる動きの原因: Motionのanimateは少し後に始まるので、UI SDKが「動きなし」と判断して先に消す。

## 並べ替えの方法（harness/list.tsx, 8行）
- glide（自作、ブラウザ標準のelement.animate）: 途中で逆にしても今の場所から戻る。外から止められる。動きを減らす設定に対応
- auto-animate: 途中で逆にすると一瞬で262px飛ぶ。一覧→詳細はできない。+3.6KB
- Motion animateLayout: 途中の逆もなめらか。document.getAnimations() に出ない（時計を差し替えれば止まる）
- View Transitions: 途中の逆は飛ぶ。300行で0.7秒に7コマ（glide 42）。要素ごとの版はSafari未対応
- GSAP Flip / anime createLayout: なめらかだが、動きを減らす設定は自分で書く。+34.7KB / +24.2KB

## 規模（0.7秒の間のコマ数 / 何も動かさないと44）
| | 300行 | 40個×8行 | iframe 24枚同時 |
|---|---|---|---|
| glide | 42 | 36 | 26 |
| auto-animate | 40 | 24 | 15 |
| Motion | 40 | 28 | 18 |
| View Transitions | 7 | 6 | 5 |

## 画面の処理が0.6秒詰まっている間（外から30コマ/秒で撮影、変化した枚数）
glide + cubic-bezier 14〜15（1回だけ0、原因は未確認）/ はね（cubic-bezier 1.4）14〜15 / linear() 2 / Motion animateLayout 2 / View Transitions 1〜2
公式: Safari 27.3 (2026-12-14) で、はみ出すcubic-bezierも別の処理で動く。linear() は27.3ではまだ、開発版では対応 https://webkit.org/blog/18684/threaded-animations-in-safari-27-3/

## ツール側の時計（harness/public/clock.js）
読み込み前に入れると、操作のちょうど100ms後の絵を毎回同じに撮れた（CSS中心2種 × 7場面で一致）。Motionも止まる。
終わりの姿は end()。UI SDKは消すまでの時間をタイマーで数えるので、getAnimations().pause() だけでは閉じる途中で消える。
注意: 時計は枠ごとに毎コマ回るので、枚数を増やす前に「待ちがあるときだけ回す」形に直す。

## 値の変更
theme.css の --duration-fast を保存 → 47ms で反映、メニューは開いたまま。部品のTSXを保存すると開いていたメニューは閉じる（どちらの案でも同じ）。シナリオの open で開き直す。

## UI SDK beta.26 で見つけた問題（どちらの案でも起きる）
1. シートを離したとき、まれに途中で止まったままになる。操作の時刻が performance.now() より先だと startAt() が一時停止し、再開しない。Linuxで発生、Macで起きるかは未確認。同時に2つ動かした重いときに出た。
2. メニューが閉じる途中で開き直すと、一瞬完全に消えてから出る。報告済みの問題 https://github.com/vercel-labs/ui/issues/2220

## 未確認
本物のMac、120Hz、本当の指、Codex、Motionの公式Solid版（12/3時点でnpm未公開 https://github.com/motiondivision/motion-solid ）。
AIには一度ずつ書かせただけで、見た目の良し悪しは採点していない。書かせたサブエージェントは起動時の記憶が見えていた可能性がある。
