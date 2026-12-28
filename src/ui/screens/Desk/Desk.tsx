import type { Element as View } from "solid-js";
import { Panel } from "../../parts/Panel";
import { Stage, type Mirrored } from "../../parts/Stage";
import { text } from "./Desk.text";
export default function Desk(
  props: {
    lang: "ja" | "en";
    canvasName: string;
    cells: readonly { id: string; x: number; y: number }[];
    side: View;
    /** 映すアプリを読めなかった */ mirrorLost?: boolean;
  } & Mirrored,
) {
  return (
    <div class="grid h-screen grid-cols-[1fr_22rem]">
      <Stage
        label={props.canvasName}
        cells={props.cells}
        frameOf={props.frameOf}
        failed={text[props.lang].cannotDraw}
        lost={props.mirrorLost ? text[props.lang].mirrorLost : null}
        onReady={props.onReady}
        fresh={props.fresh}
        onFresh={props.onFresh}
        onPoint={props.onPoint}
      />
      <Panel>{props.side}</Panel>
    </div>
  );
}
