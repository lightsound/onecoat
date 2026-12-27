import { render } from "@solidjs/web";
import Check from "./app/pages/Check";
import Desk from "./app/pages/Desk";
import Stop from "./app/pages/Stop";
import { open } from "./data/link";
import { readWindow } from "./data/window";
import "./ui/design/theme.css";
// 窓は3つ。キャンバスの窓、止めるボタンの窓（別の画面枠なので、キャンバスが固まっても動く）、人には見せない確かめ用の窓
const which = readWindow(location.search);
render(() => (which === "stop" ? <Stop /> : which === "check" ? <Check /> : <Desk />), document.getElementById("app")!);
void open();
