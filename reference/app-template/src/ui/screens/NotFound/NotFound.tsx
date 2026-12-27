import type { Lang } from "../../types";
import { Notice } from "../../parts/Notice";
import { text } from "./NotFound.text";
export default function NotFound(props: { lang: Lang }) { return <Notice title={text[props.lang].title} hint={text[props.lang].hint} />; }
