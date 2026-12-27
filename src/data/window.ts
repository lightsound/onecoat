/** この画面枠が、どの窓か。外枠が、窓を開くときの住所に書く（?window=stop は、止めるボタンの窓） */
export const readWindow = (search: string): "desk" | "stop" => (new URLSearchParams(search).get("window") === "stop" ? "stop" : "desk");
