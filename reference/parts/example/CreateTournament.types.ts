import type { Lang } from "../../types";
export type NewTournament = { name: string; game: "sf6" | "tekken8" | "other"; date: string; time: string; seats: number; email: string | null; note: string };
export type SendStatus = "idle" | "sending" | "nameTaken" | "offline";
/** today は大会の開催地での今日（2026-12-25 の形）。処理が渡す */
export type Props = { lang: Lang; today: string; status: SendStatus; onSend: (input: NewTournament) => void; onNameEdit: () => void };
