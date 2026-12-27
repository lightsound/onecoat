import type { Run } from "../../contract/page";
import type { Ask } from "../ui/types";
export const toAsk = (r: Run): Ask => ({ id: r.id, asked: r.asked, state: r.state, said: r.said, screens: r.screens });
