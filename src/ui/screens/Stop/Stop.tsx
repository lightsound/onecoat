import { Button } from "../../parts/Button";
import { Notice } from "../../parts/Notice";
import { text } from "./Stop.text";
/** 止めるボタンだけの小さな画面。キャンバスとは別の窓（別の画面枠）に出す。キャンバスが固まっても押せるように、キャンバスの物は何も使わない（2番） */
export default function Stop(props: {
  lang: "ja" | "en";
  running: readonly string[];
  /** 動いている仕事を読めなかった */ lost?: boolean;
  onStop: (ids: readonly string[]) => void;
}) {
  const t = () => text[props.lang];
  return (
    <Notice label={t().name} note={props.lost ? t().lost : t().note(props.running.length)}>
      {/* いつでも押せる。動いている仕事が無ければ、何も起きない */}
      <Button kind="main" onClick={() => props.onStop(props.running)}>
        {t().stop}
      </Button>
    </Notice>
  );
}
