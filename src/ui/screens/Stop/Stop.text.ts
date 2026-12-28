const ja = {
  stop: "止める",
  note: (n: number) => (n ? `動いている仕事: ${n}件` : "動いている仕事はありません"),
  name: "止めるボタン",
  lost: "動いている仕事を読み込めませんでした",
};
const en: typeof ja = { stop: "Stop", note: (n) => (n ? `Running: ${n}` : "Nothing is running"), name: "Stop button", lost: "Could not load the running work" };
export const text = { ja, en };
