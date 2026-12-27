// データの窓口（読む側）。本番の形を、UIが宣言した形に直す場所。
import type { Booking, Guest, Summary } from "../ui/types";
type RawGuest = { guest_id: string; full_name: string; tel: string; mail: string; birth_date: string; address: string; avatar_url: string | null };
type RawBooking = { booking_id: string; guest: RawGuest; room_name: string; check_in: string; nights: number; adults: number; children: number; state: "CONFIRMED" | "PENDING" | "CANCELLED"; amount_yen: number; memo: string | null };
const api = async <T,>(path: string, init?: RequestInit): Promise<T> => { const r = await fetch(`${import.meta.env.VITE_API}${path}`, init); if (!r.ok) throw new Error(`${path} ${r.status}`); return r.json(); };
const toGuest = (g: RawGuest): Guest => ({ id: g.guest_id, name: g.full_name, phone: g.tel, email: g.mail, ...(g.avatar_url && { photo: g.avatar_url }) });
const status = { CONFIRMED: "confirmed", PENDING: "waiting", CANCELLED: "canceled" } as const;
const toBooking = (b: RawBooking): Booking => ({ id: b.booking_id, guest: toGuest(b.guest), room: b.room_name, from: b.check_in, nights: b.nights, people: b.adults + b.children, status: status[b.state], total: b.amount_yen, ...(b.memo && { note: b.memo }) });
export const getBookings = async (): Promise<Booking[]> => (await api<{ items: RawBooking[] }>("/v2/bookings")).items.map(toBooking);
export const getBooking = async (id: string): Promise<Booking> => toBooking(await api<RawBooking>(`/v2/bookings/${id}`));
export const findGuests = async (query: string): Promise<Guest[]> => (await api<{ hits: RawGuest[] }>("/v2/guests/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }) })).hits.map(toGuest);
export const getSummary = async (): Promise<Summary> => { const s = await api<{ arrivals: number; sales_yen: number; vacant: number }>("/v2/today"); return { arrivals: s.arrivals, sales: s.sales_yen, rooms: s.vacant }; };
