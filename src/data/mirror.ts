import { Core, type Mirror } from "./mygo";
export type { Mirror };
/** 映すアプリの住所の材料。起きるまで待つ。映すアプリが無いときは port が 0 */
export const readMirror = (): Promise<Mirror> => Core.mirror();
