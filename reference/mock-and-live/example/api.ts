// 本番の読み取りの一覧。これ1つが「許した読み取り」「本番の形」「伏せる単位」を兼ねる（審査役の試作）。
export type RawGuest = { guest_id: string; full_name: string; tel: string; mail: string; birth_date: string; address: string; avatar_url: string | null };
export type RawBooking = { booking_id: string; guest: RawGuest; room_name: string; check_in: string; nights: number; adults: number; children: number; state: "CONFIRMED" | "PENDING" | "CANCELLED"; amount_yen: number; memo: string | null };
export type Api = { "GET /v2/bookings?page&status": { items: RawBooking[] }; "GET /v2/bookings/:id": RawBooking; "POST /v2/guests/search": { hits: RawGuest[] }; "GET /v2/today": { arrivals: number; sales_yen: number; vacant: number } };
