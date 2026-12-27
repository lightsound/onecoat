const ja = { stop: "止める", note: (n: number) => (n ? `動いている仕事: ${n}件` : "動いている仕事はありません"), name: "止めるボタン" };
const en: typeof ja = { stop: "Stop", note: (n) => (n ? `Running: ${n}` : "Nothing is running"), name: "Stop button" };
export const text = { ja, en };
