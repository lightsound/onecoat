const L = "佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 小林 加藤".split(" "), F = "花子 太郎 美咲 健太 さくら 大輔 結衣 翔太 恵子 誠".split(" ");
export const guests = Array.from({ length: 200 }, (_, i) => ({ n: i + 1, guest: `${L[i % 10]} ${F[(i * 7 + (i / 10 | 0)) % 10]}`, email: `guest${1000 + i * 37}@example.jp`, people: 1 + i % 4, status: i % 9 ? "confirmed" : "cancelled", date: `2027-01-${String(1 + i % 28).padStart(2, "0")}`, room: i % 5 }));
export const rooms = ["海の部屋", "山の部屋", "庭の部屋", "月の部屋", "星の部屋"];
export const secrets = [...new Set(guests.flatMap((g) => [g.guest, g.email]))];
export const leaks = (v) => { const t = typeof v === "string" ? v : JSON.stringify(v, (_, x) => typeof x === "bigint" ? String(x) : x); return secrets.filter((s) => t.includes(s)).length; };
let bad = 0; export const check = (name, ok, more = "") => { if (!ok) bad++; console.log(ok ? "OK  " : "NG  ", name, more); }; process.on("exit", () => { console.log(bad ? `失敗 ${bad}` : "全部合格"); });
export const until = async (f, ms = 4000) => { for (let t = 0; t < ms; t += 10) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 10)); } };
