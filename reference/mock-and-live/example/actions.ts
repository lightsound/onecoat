// データの窓口（変える側）。結果を名前で返す。
export const cancelBooking = async (id: string): Promise<"ok" | "tooLate"> => { const r = await fetch(`${import.meta.env.VITE_API}/v2/bookings/${id}/cancel`, { method: "POST" }); return r.ok ? "ok" : "tooLate"; };
