/** この画面枠が、どの窓か。外枠が、窓を開くときの住所に書く（?window=stop は止めるボタンの窓、?window=check は人に見せない確かめ用の窓） */
export const readWindow = (search: string): "desk" | "stop" | "check" => {
  const which = new URLSearchParams(search).get("window");
  return which === "stop" || which === "check" ? which : "desk";
};
