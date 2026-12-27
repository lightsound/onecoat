// テストが決まりの名前の一覧を読むための型（中身は ui-rules.mjs）
declare const plugin: { meta: { name: string }; rules: Record<string, unknown> };
export default plugin;
