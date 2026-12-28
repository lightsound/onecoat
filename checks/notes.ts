// 直しの記録（19番）を、表にして出す。何を何秒で直したかを、あとから読むための道具。
// 使い方: bun checks/notes.ts 記録のファイル（本体に渡している .db）
import { readNotes } from "../core/io/store";
import { tableOf } from "../core/rules/notes";
const file = process.argv[2];
if (!file) {
  console.error("使い方: bun checks/notes.ts 記録のファイル");
  process.exit(2);
}
console.log(tableOf(readNotes(file)));
