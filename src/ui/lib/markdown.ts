import { Marked, type Token, type Tokens } from "marked";
import remend from "remend";
/** AIの文を、出してよい形だけに直す。HTMLは文字のまま、リンクは https だけ */
export type Inline = { is: "text" | "strong" | "code" | "break"; text: string } | { is: "link"; text: string; href: string };
export type Block =
  | { is: "p"; parts: Inline[] }
  | { is: "head"; parts: Inline[] }
  | { is: "list"; ordered: boolean; start: number; items: Block[][] }
  | { is: "table"; rows: Inline[][][] }
  | { is: "code"; text: string };
// 日本語では **「角」**を のように、かっこのすぐ外に文字が続く。標準の決まりだと太字にならないので、足す
const CLOSED = /^\*\*(?=\S)((?:[^*\n]|\*(?!\*))*?\S)\*\*(?!\*)/;
// 書いている途中だけ: まだ閉じていない太字は、今ある所までを太字にする。開いた印だけが届いた所では、印を見せない
const OPEN = /^\*\*(?=\S)((?:[^*\n]|\*(?!\*))*?)\*?$/;
const BARE = /^\*\*$/;
const reader = (writing: boolean) =>
  new Marked({
    extensions: [
      {
        name: "strong",
        level: "inline",
        start: (s) => s.indexOf("**"),
        tokenizer(s) {
          const m = CLOSED.exec(s) ?? (writing ? OPEN.exec(s) : null);
          if (m) return { type: "strong", raw: m[0], text: m[1], tokens: this.lexer.inlineTokens(m[1]!) };
          return writing && BARE.test(s) ? { type: "text", raw: s, text: "" } : undefined;
        },
      },
    ],
  });
const read = reader(false);
const readWriting = reader(true);
const plain = (t: Token): string => ("tokens" in t && t.tokens ? t.tokens.map(plain).join("") : "text" in t ? String(t.text) : t.raw);
function inline(tokens: readonly Token[] = []): Inline[] {
  return tokens.flatMap((t): Inline[] => {
    if (t.type === "text" && t.raw !== "" && t.text === "") return [];
    if (t.type === "strong") return [{ is: "strong", text: plain(t) }];
    if (t.type === "codespan") return [{ is: "code", text: plain(t) }];
    if (t.type === "br") return [{ is: "break", text: "" }];
    if (t.type === "link") {
      const l = t as Tokens.Link;
      return [l.href.startsWith("https://") ? { is: "link", text: plain(l), href: l.href } : { is: "text", text: plain(l) }];
    }
    if (t.type === "text" && "tokens" in t && t.tokens) return inline(t.tokens);
    return [{ is: "text", text: t.type === "html" ? t.raw : plain(t) }];
  });
}
const shape = (tokens: readonly Token[]): Block[] =>
  tokens.flatMap((t): Block[] => {
    if (t.type === "space" || t.type === "hr" || t.type === "checkbox") return [];
    if (t.type === "code") return [{ is: "code", text: (t as Tokens.Code).text }];
    if (t.type === "table") {
      const b = t as Tokens.Table;
      return [{ is: "table", rows: [b.header, ...b.rows].map((r) => r.map((c) => inline(c.tokens))) }];
    }
    if (t.type === "list") {
      const l = t as Tokens.List;
      return [{ is: "list", ordered: l.ordered, start: Number(l.start) || 1, items: l.items.map((i) => shape(i.tokens)) }];
    }
    if (t.type === "blockquote") return shape((t as Tokens.Blockquote).tokens);
    const parts: Inline[] = "tokens" in t && t.tokens ? inline(t.tokens) : [{ is: "text", text: t.raw }];
    return [t.type === "heading" ? { is: "head", parts } : { is: "p", parts }];
  });
export const blocks = (source: string, writing = false): Block[] =>
  // 太字は、上の決まり（日本語のかっこ）を知っているこちらで閉じる。remendに任せると、閉じた太字のあとに余分な印を足してしまう
  writing ? shape(readWriting.lexer(remend(source, { linkMode: "text-only", bold: false }))) : shape(read.lexer(source));
