import { createMemo, createSignal, For, Match, onCleanup, Show, Switch } from "solid-js"; import { useNavigate, useParams } from "@solidjs/router"; import { api, onChange, type Book } from "../api";
/** サーバーが変わったら読み直す */
export function live<T>(read: () => Promise<T>) { const [n, set] = createSignal(0); onCleanup(onChange(() => set((x) => x + 1))); return [createMemo(() => { n(); return read(); }), () => set((x) => x + 1)] as const; }
export const Shelf = () => { const [books] = live(() => api.books()); return <main class="page"><h1>本棚</h1><For each={books()}>{(b) => <a class="row" href={`/books/${b.id}`}>{b.title}<small>{b.status === "free" ? "借りられます" : "貸し出し中"}</small></a>}</For></main>; };
export const BookPage = () => {
  const params = useParams<{ id: string }>(), go = useNavigate(), [book, reload] = live(() => api.book(params.id)), [busy, setBusy] = createSignal(false), [message, setMessage] = createSignal("");
  const borrow = async () => { setBusy(true); setMessage(""); try { if ((await api.borrow(params.id)) === "taken") setMessage("ほかの人が先に借りました"); } catch { setMessage("通信が切れました。もう一度お試しください"); } setBusy(false); reload(); };
  const giveBack = async () => { setBusy(true); setMessage(""); try { await api.giveBack(params.id); go("/", { replace: true }); } catch { setMessage("通信が切れました。もう一度お試しください"); } setBusy(false); reload(); };
  const is = (...s: Book["status"][]) => s.includes(book().status);
  return <main class="page"><Show when={message()}><p role="alert">{message()}</p></Show><Switch>
    <Match when={is("free")}><h1>{book().title}</h1><p>{book().author}</p><button class="btn" data-kind="main" disabled={busy()} onClick={borrow}>借りる</button></Match>
    <Match when={is("reading", "late")}><h1>{is("late") ? "返す日を過ぎています" : "借りています"}</h1><p>{book().title}、2週間まで</p><button class="btn" data-kind="main" disabled={busy()} onClick={giveBack}>返却ポストに入れた</button></Match>
    <Match when={is("posted")}><h1>返却を確かめています</h1><p>図書館が受け取ると終わります</p></Match>
    <Match when={is("returned")}><h1>返しました</h1></Match>
  </Switch><a class="btn" href="/">本棚へ</a></main>;
};
