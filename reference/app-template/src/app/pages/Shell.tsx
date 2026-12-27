import { Errored, Loading, type ParentProps } from "solid-js";
import Screen from "../../ui/screens/Shell/Shell";
import { Arrived } from "../../ui/parts/Arrived";
import { changeLang, lang } from "../lang";
/** 画面のバグで描けなかったときも、上の帯は残す。届くまでの待ちと失敗は画面が値で受け取る */
export default function Shell(props: ParentProps) { return <Screen lang={lang()} onLangChange={changeLang}><Errored fallback={(_e, reset) => <Arrived lang={lang()} from={{ is: "failed" }} missing={null} onRetry={reset}>{() => null}</Arrived>}><Loading>{props.children}</Loading></Errored></Screen>; }
