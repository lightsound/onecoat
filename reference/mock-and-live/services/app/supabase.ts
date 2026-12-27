// supabase gen types typescript が作る形
export type Database = { public: { Tables: {
  rooms: { Row: { id: number; name: string; price: number }; Insert: {}; Update: {}; Relationships: [] };
  bookings: { Row: { id: string; room_id: number; guest_name: string; email: string | null; people: number; date: string; status: Database["public"]["Enums"]["booking_status"] }; Insert: {}; Update: {}; Relationships: [{ foreignKeyName: "b"; columns: ["room_id"]; isOneToOne: false; referencedRelation: "rooms"; referencedColumns: ["id"] }] };
}; Views: {}; Functions: { monthly: { Args: { month: number }; Returns: { guest_name: string; total: number }[] } }; Enums: { booking_status: "confirmed" | "cancelled" }; CompositeTypes: {} } };
type T = Database["public"]["Tables"]; export declare const reads: { [K in keyof T]: T[K]["Row"] };
