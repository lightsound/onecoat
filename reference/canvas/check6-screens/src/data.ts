import type { Track } from "@ui";
const titles = ["Solar Drift", "Glass Meridian", "Low Orbit", "Paper Satellites", "夜の温室", "Harbor Lights", "雨粒の地図", "Slow Comet", "Tidal Memory", "青い梯子", "North Window", "Afterglow"];
const artists = ["Kei Atlas", "Noor Vale", "Tidal Room", "Ines Moro", "山の音楽堂", "Haruka K.", "The Quiet Engine"];
export const people = ["青木 結衣", "North 健", "南 ひかり", "佐藤 蓮", "Kim Ara", "ハルカ", "森下 葵", "Leo Martin"];
export const shops = ["青木 商店", "North & Pine", "株式会社みなと", "Kei Atlas", "ハルカ工房", "Tidal Room", "山の音楽堂"];
export const track = (n: number): Track => ({ id: `t${n}`, title: titles[n % 12]!, artist: artists[(n * 5) % 7]!, seconds: 150 + (n * 37) % 200, seed: n * 7 + 4 });
export const tracks = (n: number, from: number) => Array.from({ length: n }, (_, i) => track(from * 3 + i));
/// 通貨の印は、importではなく実行時の設定から読む（つながりを調べても出てこない例）
export const yen = (n: number) => `${(globalThis as any).app?.yen ?? "¥"}${(((n * 7919) % 480) * 100 + 1200).toLocaleString("ja-JP")}`;
