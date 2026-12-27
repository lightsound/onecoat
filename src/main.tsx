import { render } from "@solidjs/web";
import Desk from "./app/pages/Desk";
import Stop from "./app/pages/Stop";
import { open } from "./data/link";
import { readWindow } from "./data/window";
import "./ui/design/theme.css";
// 窓は2つ。キャンバスの窓と、止めるボタンの窓（別の画面枠なので、キャンバスが固まっても動く）
const which = readWindow(location.search);
render(() => (which === "stop" ? <Stop /> : <Desk />), document.getElementById("app")!);
void open();
