const ja = {
  chat: "相談",
  files: "ファイル",
  send: "頼む",
  undo: "戻す",
  ask: "直したいことを書く",
  panel: "横の画面",
  screens: (n: number) => `${n}枚`,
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
  state: { thinking: "Thinking", checking: "Checking", done: "Changed", undone: "Undone", failed: "Not changed" },
};
export const text = { ja, en };
