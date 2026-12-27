// 1枚の画面。source: story=値を直接渡す / mock=containerに見本で答える / live=containerに本番で答える
import { createComponent, createMemo, Errored, Loading } from "solid-js"; import { render } from "@solidjs/web"; import "../ui/ui.css";
import * as ui from "../ui/screens"; import { samples } from "../ui/samples"; import { states } from "./states"; import shapes from "virtual:shapes";
const q = new URLSearchParams(location.search), name = q.get("screen")!, source = q.get("source") ?? "story", root = document.getElementById("root")!; const w = window as any; w.__errors = [];
addEventListener("error", (e) => w.__errors.push(String(e.error?.message ?? e.message))); addEventListener("unhandledrejection", (e) => w.__errors.push(String(e.reason?.message ?? e.reason)));
const world: Record<string, (...a: any[]) => any> = { getBookings: () => samples.Booking, getBooking: (id) => samples.Booking.find((b) => b.id === id) ?? samples.Booking[0], findGuests: (s) => samples.Guest.filter((g) => g.name.includes(s)), getSummary: () => samples.Summary[0] };
w.__asked = [];
w.__port = async (kind: string, fn: string, args: any[]) => {
  if (source === "fork") { const f = (w.__fork ??= { rows: null }); f.rows ??= (await ask("getBookings", [])); if (fn === "cancelBooking") { f.rows = f.rows.map((b: any) => (b.id === args[0] ? { ...b, status: "canceled" } : b)); return "ok"; } if (fn === "getBookings") return f.rows; if (fn === "getBooking") return f.rows.find((b: any) => b.id === args[0]) ?? f.rows[0]; }
  if (kind === "write") { w.__asked.push([fn, args]); return new Promise(() => {}); } // 変える操作はどちらでも送らない
  if (source === "mock") return structuredClone(world[fn]!(...args));
  if (source === "live2") return ((await import("../app/data.ts?real")) as any)[fn](...args); // 審査役の試作: 窓口をそのまま画面の中で動かす（行き先は /__api）
  return ask(fn, args);
};
async function ask(fn: string, args: any[]) { const r = await fetch("/__port", { method: "POST", body: JSON.stringify({ name: fn, args }) }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j.value; }
const Fallback = (e: any) => { const m = String((e() as Error)?.message ?? e()); w.__errors.push(m); return <pre data-crash>{m}</pre>; };
const show = (f: () => any) => render(() => <Errored fallback={Fallback}><Loading>{f()}</Loading></Errored>, root);
async function fromSaved() { const { saved } = await import("../ui/saved"); const g = saved.map((b) => b.guest); return name === "BookingList" ? [{ args: { bookings: saved } }] : name === "BookingDetail" ? saved.map((booking) => ({ args: { booking } })) : name === "GuestList" ? [{ args: { guests: g, query: "" } }] : [{ args: { summary: { arrivals: 7, sales: 483000, rooms: 3 }, arrivals: saved } }]; }
w.__states = () => states((shapes as any)[name + "Props"], samples as any).map((s) => s.name);
if (["story", "full", "saved"].includes(source)) {
  const all: any[] = source === "full" ? Object.values(((await import("../ai/full1/out")) as any)[name]) : source === "saved" ? await fromSaved() : states((shapes as any)[name + "Props"], samples as any); w.__count = all.length;
  const st = all[Number(q.get("i") ?? 0)]!; w.__fail = JSON.stringify(st.data ?? {}).includes("failed");
  const vals = new Map(Object.keys(st.args).map((k) => [k, createMemo(() => st.data?.[k] === "loading" ? new Promise(() => {}) : st.data?.[k] === "failed" ? Promise.reject(new Error("失敗の見本")) : st.args[k])]));
  const props = new Proxy({}, { get: (_, k) => vals.get(k as string)?.(), has: (_, k) => vals.has(k as string), ownKeys: () => [...vals.keys()], getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, get: () => vals.get(k as string)?.() }) });
  show(() => createComponent((ui as any)[name], props));
} else { const P = ((await import("../app/pages")) as any)[name]; show(() => <P id={q.get("id") ?? "b-1001"} />); }
