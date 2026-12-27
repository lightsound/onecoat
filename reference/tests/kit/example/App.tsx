import { createRouter, type RouterHistory } from "@solidjs/router"; import { BookPage, Shelf } from "./pages/books";
export default (history?: RouterHistory) => createRouter({ history, routes: [{ path: "/", component: Shelf }, { path: "/books/:id", component: BookPage }] });
