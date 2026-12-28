import { createMemo, For, Show } from "solid-js";
import { readLooks, writeLooked } from "../../data/link";
import { writeLook } from "../../data/look";
import { readMirror } from "../../data/mirror";
import { Frame } from "../../ui/parts/Frame";
import { frameUrl } from "../rules";
/** 確かめ用の窓（人には見せない）。本体に頼まれた画面を、元の大きさの枠で開き直し、見た目を調べて、結果を返す（11番）。何枚か頼まれたら、同じ場所に重ねて同時に開く */
export default function Check() {
  const mirror = createMemo(() => readMirror(), { loadingValue: null });
  const jobs = createMemo(() => readLooks(), { loadingValue: [] });
  return (
    // 頼まれるたびに、枠を作り直す（前の画面の状態を引きずらない）
    <For each={jobs()} keyed={(j) => j.n}>
      {(job) => (
        // 枠ごとに別の名前（別の住所）にして、1枚が固まってもほかを巻き込まないようにする
        <Show when={frameUrl(mirror(), `check${job().n}`, job().path)} keyed>
          {(url) => (
            <Frame
              src={url}
              title="check"
              x={0}
              y={0}
              z={1}
              w={1200}
              h={800}
              ref={(el) => {
                const now = job();
                void writeLook(() => el.contentWindow, now.n, now.want).then((seen) => writeLooked(now.n, seen));
              }}
            />
          )}
        </Show>
      )}
    </For>
  );
}
