import { render } from "@solidjs/web";
import Desk from "./app/pages/Desk";
import { open } from "./data/link";
import "./ui/design/theme.css";
render(() => <Desk />, document.getElementById("app")!);
void open();
