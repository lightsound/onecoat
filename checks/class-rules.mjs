// ツール専用の検査: classは決まった文字列だけ / (--変数) は存在するものだけ
// 決まり1つが、下の1つの塊。どの決まりにも checks/rules.test.ts に「止まる」「通る」のテストがある。
import fs from "node:fs";

// ---- static-class: classは決まった文字列1つで書く

const staticClass = {
  create(c) {
    return {
      JSXAttribute(n) {
        if (n.name.name !== "class") return;
        const written = n.value?.type === "Literal"; // class="…"
        const passedOn = n.value?.expression?.type === "MemberExpression"; // class={p.class} のように、受け取った物をそのまま渡す
        if (!written && !passedOn) c.report({ node: n, message: "classは決まった文字列1つで書く。状態の切り替えは data-属性と data-名前: で行う。" });
      },
    };
  },
};

// ---- known-vars: class の中の (--変数) は、ある物だけ

// デザインシステムのファイルで決めた変数
const theme = new Set(fs.readFileSync("src/ui/design/theme.css", "utf8").match(/--[\w-]+(?=\s*:)/g));

// UI SDKが、動いている間に置く変数
const sdk =
  /^--(?:anchor-(?:width|height)|available-(?:width|height)|transform-origin|arrow-offset|active-tab-\w+|dialog-stack|drawer-\w+|keyboard-inset|visual-viewport-\w+|toast-\w+|sheet-backdrop)$/;

const knownVars = {
  create(c) {
    const local = new Set(); // 同じファイルの style={{ "--名前": … }} で作った変数
    const used = []; // [classの属性, 変数の名前]
    return {
      JSXAttribute(n) {
        if (n.name.name === "style" && n.value?.expression?.type === "ObjectExpression") {
          for (const p of n.value.expression.properties) local.add(p.key?.value);
        }
        if (n.name.name === "class" && n.value?.type === "Literal") {
          // w-(--名前) と bg-(color:--名前) の形を拾う
          for (const m of n.value.value.matchAll(/\(([\w-]+:)?(--[\w-]+)\)/g)) used.push([n, m[2]]);
        }
      },
      // style が class より後ろに書いてあってもよいように、ファイルを読み終えてから比べる
      "Program:exit"() {
        for (const [n, v] of used) {
          if (!theme.has(v) && !sdk.test(v) && !local.has(v)) c.report({ node: n, message: `${v} という変数はありません。` });
        }
      },
    };
  },
};

export default {
  meta: { name: "onecoat" },
  rules: { "static-class": staticClass, "known-vars": knownVars },
};
