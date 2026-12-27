import { createRouter } from "@solidjs/router";
import { lazy } from "solid-js";
import Shell from "./pages/Shell";
// 1画面1行。読み込みもこの行の中に書く（2つの案が同時に足しても、行がぶつかるだけで済む）
const children = [
  { path: "/s/:slug", component: lazy(() => import("./pages/Tournament")) },
  { path: "/*rest", component: lazy(() => import("./pages/NotFound")) },
];
export const Router = createRouter({ routes: [{ path: "/", component: Shell, children }] });
