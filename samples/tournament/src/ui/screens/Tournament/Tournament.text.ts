const ja = {
  notFound: "大会が見つかりません", notFoundHint: "アドレスを確かめてください。",
  phase: { before: "組み合わせ前", running: "進行中", finished: "終了" },
  state: { waiting: "まだ", ready: "対戦できます", finished: "終わり", cancelled: "取り消し", bye: "不戦勝" },
  side: { winners: "勝者側", losers: "敗者側", final: "決勝" },
  round: (n: number) => `${n}回戦`, undecided: "未定", noMatches: "組み合わせが決まると、ここに表が出ます。",
  zoomIn: "拡大", zoomOut: "縮小", zoomReset: "元の大きさ",
  standings: "順位", rank: (n: number) => `${n}位`, record: (w: number, l: number) => `${w}勝${l}敗`,
  report: "結果を入れる", winner: "勝った人", score: (name: string) => `${name} の点数`, send: "送る", sending: "送っています", cancel: "やめる",
  reportError: {
    tie: "引き分けは入れられません。", winnerLower: "勝った人の点数を大きくしてください。",
    taken: "ほかの人が先に入れました。閉じて表を確かめてください。", offline: "送れませんでした。もう一度送ってください。",
  },
};
const en: typeof ja = {
  notFound: "Tournament not found", notFoundHint: "Check the address.",
  phase: { before: "Not drawn yet", running: "In progress", finished: "Finished" },
  state: { waiting: "Waiting", ready: "Ready to play", finished: "Finished", cancelled: "Cancelled", bye: "Bye" },
  side: { winners: "Winners bracket", losers: "Losers bracket", final: "Final" },
  round: (n) => `Round ${n}`, undecided: "To be decided", noMatches: "The bracket appears here once it is drawn.",
  zoomIn: "Zoom in", zoomOut: "Zoom out", zoomReset: "Actual size",
  standings: "Standings", rank: (n) => `#${n}`, record: (w, l) => `${w} W, ${l} L`,
  report: "Enter result", winner: "Winner", score: (name) => `Score for ${name}`, send: "Send", sending: "Sending", cancel: "Cancel",
  reportError: {
    tie: "A draw is not allowed.", winnerLower: "The winner needs the higher score.",
    taken: "Someone else entered this result first. Close and check the bracket.", offline: "The result was not sent. Send it again.",
  },
};
export const text = { ja, en };
export type Text = typeof ja;
