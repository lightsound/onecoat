/// 人の丸い印。名前の1文字目を出す
export function Avatar(p: { name: string; seed: number; size?: number }) {
  return <span aria-hidden="true" style={{ width: `${p.size ?? 44}px`, height: `${p.size ?? 44}px`, "border-radius": "50%", display: "grid", "place-items": "center", flex: "none", color: "#fff", "font-weight": 700, "font-size": `${(p.size ?? 44) * 0.42}px`, background: `linear-gradient(135deg, hsl(${(p.seed * 47) % 360} 45% 48%), hsl(${(p.seed * 83) % 360} 45% 32%))` }}>{[...p.name][0]}</span>;
}
