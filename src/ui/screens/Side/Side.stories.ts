import { asks, files } from "../../samples";
const base = { lang: "ja" as const, asks, files, onAsk: () => {}, onUndo: () => {}, onLink: () => {}, onPick: () => {} };
export const 相談が2件 = { args: base };
export const 二千件 = { args: { ...base, asks: Array.from({ length: 2000 }, (_, i) => ({ ...asks[0]!, id: `x${i}`, asked: `頼みごと ${i}` })) } };
