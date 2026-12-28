// 本体を本当に起こすテストが使う小道具。本体が外枠へ書く行を、1通ずつ読む
import { Schema } from "effect";
import { ToShell } from "../contract/shell";
const read = Schema.decodeUnknownSync(Schema.fromJsonString(ToShell));
/** 本体の出力を、行ごとの知らせにして順に渡す。行の途中で切れて届いても、日本語が壊れない */
export async function* heard(out: ReadableStream<Uint8Array>): AsyncGenerator<ToShell> {
  let rest = "";
  const text = new TextDecoder();
  for await (const chunk of out) {
    rest += text.decode(chunk, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    for (const l of lines) yield read(l);
  }
}
