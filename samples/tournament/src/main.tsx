import { render } from "@solidjs/web";
import { Router } from "./app/routes";
import "./ui/design/theme.css";
render(() => <Router />, document.getElementById("app")!);
