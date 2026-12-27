import type { Lang } from "../types";
const TAG = { ja: "ja-JP", en: "en-US" } as const;
const WEEKDAY_AND_DAY = { weekday: "short", day: "numeric" } as const;
const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** ブラウザの版によって特別な空白が混ざるので、普通の空白にそろえる */
const write = (at: Date, zone: string, lang: Lang, parts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(TAG[lang], { ...parts, timeZone: zone }).format(at).replace(/\s/g, " ");
const month = (lang: Lang) => (lang === "ja" ? "long" : "short");
const dateIn = (at: Date, zone: string, lang: Lang) => write(at, zone, lang, { ...WEEKDAY_AND_DAY, year: "numeric", month: month(lang) });
const timeIn = (at: Date, zone: string, lang: Lang) => write(at, zone, lang, { hour: "numeric", minute: "2-digit" });
const join = (date: string, time: string, lang: Lang) => (lang === "ja" ? `${date} ${time}` : `${date}, ${time}`);

/** その場所での日時。ja「2026年12月26日(土) 19:00」 en「Sat, Dec 26, 2026, 7:00 PM」 */
export function when(at: string, zone: string, lang: Lang): string {
  const moment = new Date(at);
  return join(dateIn(moment, zone, lang), timeIn(moment, zone, lang), lang);
}

/** 始まりと終わり。同じ日なら日付は1度だけ。英語で午前・午後も同じなら、それも1度だけ */
export function span(from: string, to: string, zone: string, lang: Lang): string {
  const [start, end] = [new Date(from), new Date(to)];
  const dash = lang === "ja" ? "〜" : " – ";
  const date = dateIn(start, zone, lang);
  if (date !== dateIn(end, zone, lang)) return `${when(from, zone, lang)}${dash}${when(to, zone, lang)}`;
  const [startTime, endTime] = [timeIn(start, zone, lang), timeIn(end, zone, lang)];
  const half = / [AP]M$/;
  const sameHalf = lang === "en" && half.exec(startTime)?.[0] === half.exec(endTime)?.[0];
  return join(date, `${sameHalf ? startTime.replace(half, "") : startTime}${dash}${endTime}`, lang);
}

const JA_UNIT = { minute: "分", hour: "時間", day: "日" };
/** どれだけ前か後か。1分未満は「たった今」、60分未満は分、24時間未満は時間、それ以上は日（切り捨て） */
export function ago(at: string, now: string, lang: Lang): string {
  const gap = Date.parse(at) - Date.parse(now);
  const size = Math.abs(gap);
  const past = gap < 0;
  if (size < MINUTE) return lang === "ja" ? "たった今" : "just now";
  const [unit, length] = size < HOUR ? (["minute", MINUTE] as const) : size < DAY ? (["hour", HOUR] as const) : (["day", DAY] as const);
  const n = Math.floor(size / length);
  if (unit === "day" && n === 1) return lang === "ja" ? (past ? "昨日" : "明日") : past ? "yesterday" : "tomorrow";
  if (lang === "ja") return `${n}${JA_UNIT[unit]}${past ? "前" : "後"}`;
  return new Intl.RelativeTimeFormat(TAG.en, { numeric: "always" }).format(past ? -n : n, unit);
}

/** 時刻の無い日付。ja「12月26日(土)」 en「Sat, Dec 26」 */
export function day(date: string, lang: Lang): string {
  return write(new Date(`${date}T00:00:00Z`), "UTC", lang, { ...WEEKDAY_AND_DAY, month: month(lang) });
}

const SUFFIX: Record<Intl.LDMLPluralRule, string> = { one: "st", two: "nd", few: "rd", other: "th", zero: "th", many: "th" };
/** 順位。ja「3位」 en「3rd」 */
export function place(n: number, lang: Lang): string {
  return lang === "ja" ? `${n}位` : `${n}${SUFFIX[new Intl.PluralRules(TAG.en, { type: "ordinal" }).select(n)]}`;
}

/** 人数。ja「1,024人」 en「1 player」「1,024 players」 */
export function players(n: number, lang: Lang): string {
  const count = new Intl.NumberFormat(TAG[lang]).format(n);
  return lang === "ja" ? `${count}人` : `${count} ${n === 1 ? "player" : "players"}`;
}
