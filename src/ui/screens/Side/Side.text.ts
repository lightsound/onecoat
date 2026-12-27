const ja = {
  chat: "相談",
  files: "ファイル",
  send: "頼む",
  undo: "戻す",
  ask: "直したいことを書く",
  panel: "横の画面",
  screens: (n: number) => `${n}枚`,
  target: (file: string, line: number) => `指している所: ${file} の ${line}行目`,
  kept: "戻していません。同じ所が、あとから書き直されていました。",
  unlooked: "見た目は確かめられませんでした",
  state: { thinking: "考え中", checking: "確認中", done: "直しました", undone: "戻しました", failed: "直していません" },
};
const en: typeof ja = {
  chat: "Chat",
  files: "Files",
  send: "Ask",
  undo: "Undo",
  ask: "What should change?",
  panel: "Side panel",
  screens: (n) => `${n} screens`,
  target: (file, line) => `Pointing at ${file}, line ${line}`,
  kept: "Not undone. The same place was rewritten afterwards.",
  unlooked: "The look of the screen could not be checked",
  state: { thinking: "Thinking", checking: "Checking", done: "Changed", undone: "Undone", failed: "Not changed" },
};
export const text = { ja, en };
