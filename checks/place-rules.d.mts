// テストが、箱の間の決まり（box）を直に動かすための型（中身は place-rules.mjs）
declare const plugin: {
  meta: { name: string };
  rules: {
    box: {
      create: (context: {
        filename: string;
        report: (found: { message: string }) => void;
      }) => Partial<Record<"ImportDeclaration" | "ExportNamedDeclaration" | "ExportAllDeclaration" | "ImportExpression", (node: object) => void>>;
    };
  } & Record<string, unknown>;
};
export default plugin;
