const V = "^(?:[^\\s]*:)?";
const restrict = [
  { pattern: V + "-?[a-z][a-z-]*-\\d*\\.(?:25|75)$", message: "余白は 0.5 刻みまで。" },
  { pattern: V + "shadow-\\[.*$", message: "影は決めた名前を使う。" },
];
const screenRestrict = [
  ...restrict,
  {
    pattern: V + "(?:bg|text|border|rounded|shadow|font|outline|ring|fill|stroke|from|via|to)(?:-.*)?$",
    message: "色・角丸・文字は部品に書く。src/ui/parts の部品を使う。",
  },
];
const own = (...names: string[]) => Object.fromEntries(names.map((n) => ["ui-only/" + n, "error" as const]));
export const lint = {
  options: { typeAware: true, typeCheck: false },
  ignorePatterns: [
    "dist*/**",
    "build/**",
    "src/data/mygo.ts",
    "checks/**",
    "reference/**",
    "samples/**",
    "**/*.test.ts",
    "**/*.browser.test.tsx",
    "*.config.ts",
    "node_modules/**",
  ],
  jsPlugins: [
    "@shadcn/lint",
    "./checks/class-rules.mjs",
    "./checks/ui-rules.mjs",
    "./checks/place-rules.mjs",
    { name: "better-tailwindcss", specifier: "eslint-plugin-better-tailwindcss" },
  ],
  categories: { correctness: "error" as const },
  settings: { shadcn: { ui: "src/ui/parts" }, "better-tailwindcss": { entryPoint: "src/ui/design/theme.css" } },
  rules: {
    "typescript/no-floating-promises": "error",
    "typescript/no-misused-promises": "error",
    "typescript/switch-exhaustiveness-check": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "off",
    "place/box": "error",
    "place/no-off": "error",
    "place/no-swallow": "error",
  },
  overrides: [
    {
      files: ["src/ui/**/*.{ts,tsx}"],
      rules: {
        ...own("imports", "globals", "clock", "tags", "borrow", "no-module-state"),
        "shadcn/no-raw-colors": "error",
        "shadcn/no-arbitrary-values": ["error", { allow: ["grid-cols-*", "grid-rows-*"] }],
        "shadcn/no-inline-styles": "error",
        "shadcn/no-unknown-classes": "error",
        "onecoat/static-class": "error",
        "onecoat/known-vars": "error",
        "better-tailwindcss/no-conflicting-classes": "error",
        "better-tailwindcss/no-unknown-classes": "error",
        "better-tailwindcss/no-restricted-classes": ["error", { restrict }],
      },
    },
    { files: ["src/ui/screens/**/*.tsx"], rules: { ...own("calc"), "better-tailwindcss/no-restricted-classes": ["error", { restrict: screenRestrict }] } },
    { files: ["src/ui/parts/**/*.tsx"], rules: own("calc") },
    { files: ["src/app/**/*.{ts,tsx}"], rules: own("no-markup", "no-io", "borrow", "no-words") },
    { files: ["src/data/**/*.ts"], rules: own("no-ui", "borrow", "no-words") },
    { files: ["src/**"], rules: { ...own("place"), "place/whole-props": "error" } },
    { files: ["core/rules/**", "stage/plan.ts", "contract/**"], rules: { "place/pure": "error" } },
    { files: ["core/**", "src/data/**", "src/app/**"], rules: { "place/no-default": "error" } },
  ],
};
