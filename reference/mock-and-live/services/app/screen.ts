// 画面側（container）。データの出どころを知らない
import { createMemo } from "solid-js"; import type { Booking } from "./windows.ts";
export const screen = (data: { bookings(): Promise<Booking[]> | AsyncIterable<Booking[]> }) => { const list = createMemo(() => data.bookings()); return createMemo(() => `${list().length}件 ${list()[0].guest}様 ${list()[0].cancelled ? "取り消し" : "確定"}`); };
