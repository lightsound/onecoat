import { mock } from "../kit/mock"; import type { Api, Book } from "./api";
type Db = { books: Book[] }; const of = (db: Db, id: string) => db.books.find((b) => b.id === id)!;
export default mock<Api>()({
  id: "a", start: (): Db => ({ books: [{ id: "a", title: "海の図鑑", author: "見本 太郎", status: "free" }, { id: "b", title: "山の図鑑", author: "見本 花子", status: "reading" }] }),
  read: { books: (db) => db.books, book: (db, id) => of(db, id) },
  act: { borrow: { ok: (db, id) => { of(db, id).status = "reading"; return "ok"; }, taken: () => "taken" }, giveBack: { ok: (db, id) => { of(db, id).status = "posted"; return "ok"; } } },
  events: {
    twoWeeks: { label: "2週間たった", run: (db, id) => { const b = of(db, id); if (b.status !== "reading") return false; b.status = "late"; return true; } },
    arrived: { label: "図書館が本を受け取った", run: (db, id) => { const b = of(db, id); if (b.status !== "posted") return false; b.status = "returned"; return true; } },
  },
});
