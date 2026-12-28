// 画面のテスト（*.browser.test.tsx）が一緒に使う小道具。ブラウザの中で動くので、型は画面の確かめ（tsc -p src）が見る（core/tsconfig.json からは外した）。
// 映すアプリを本当に起こして見るテストのための物（起こす側は checks/mirror-commands.ts）
import { commands } from "vitest/browser";
declare module "vitest/browser" {
  interface BrowserCommands {
    mirrorUp: () => Promise<{ port: number; secret: string }>;
    mirrorEdit: () => Promise<boolean>;
  }
}
/** 縦に3枚。どれも窓に入る */
export const three = [0, 1, 2].map((i) => ({ id: `s${i}`, x: 0, y: i * 1000 }));
/** 枠の中のアプリから届く知らせを聞き、合う知らせを送ってきた枠を数える */
export const hear = (want: (said: string) => boolean) => {
  const from = new Set<MessageEventSource>();
  const on = (e: MessageEvent<unknown>) => {
    if (typeof e.data === "string" && want(e.data) && e.source) from.add(e.source);
  };
  addEventListener("message", on);
  return { count: () => from.size, stop: () => removeEventListener("message", on) };
};
/**
 * 映すアプリを起こし、画面を置く空の場所を作り、枠の「動いている」の知らせを聞き始める。
 * frameOf は、枠の番号から映す住所（枠ごとに名前の違う住所）。alive は、動き出した枠を数える。
 */
export const mirrorStage = async () => {
  const up = await commands.mirrorUp();
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const alive = hear((said) => said === "fixture-alive");
  return { el, alive, frameOf: (slot: number) => `http://f${slot}-${up.secret}.localhost:${up.port}/` };
};
/** 映しているアプリの入口のファイルを直して保存し、frames 枚の枠が、直したあとのコードで動き出すのを待つ（30秒まで） */
export const mirrorEdited = async (frames: number) => {
  const edited = hear((said) => said === "fixture-edited");
  const saved = await commands.mirrorEdit();
  if (!saved) throw new Error("映しているアプリのファイルを直せない");
  for (let i = 0; i < 300 && edited.count() < frames; i++) await new Promise((r) => setTimeout(r, 100));
  edited.stop();
  return edited.count();
};
