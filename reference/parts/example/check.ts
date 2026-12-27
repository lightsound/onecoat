import { count, isEmail, within } from "../../lib/form";
import type { NewTournament } from "./CreateTournament.types";
export type Draft = { name: string; game: NewTournament["game"] | null; date: string; time: string; seats: string; email: string; note: string };
export const EMPTY: Draft = { name: "", game: null, date: "", time: "", seats: "16", email: "", note: "" };
/** 欄ごとの間違い。無ければ null */
export const check = (d: Draft, today: string) => ({
  name: !d.name.trim() ? "nameEmpty" : count(d.name.trim()) > 40 ? "nameLong" : null,
  game: d.game ? null : "gameEmpty",
  date: !d.date ? "dateEmpty" : d.date <= today ? "dateEarly" : null,
  time: d.time ? null : "timeEmpty",
  seats: within(d.seats, 2, 128) ? null : "seatsWrong",
  email: !d.email.trim() || isEmail(d.email.trim()) ? null : "emailWrong",
  note: count(d.note) > 200 ? "noteLong" : null,
} as const);
