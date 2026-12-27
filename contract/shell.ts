// 本体と外枠が話す言葉。Goの型は checks/gen-go.ts がここから作る
import { Schema as S } from "effect";
export const ToCore = S.Union([
  S.Struct({ t: S.Literal("ping"), n: S.Int }),
  S.Struct({ t: S.Literal("stop"), run: S.String }),
  S.Struct({ t: S.Literal("page"), page: S.Int, body: S.String }),
]);
export const ToShell = S.Union([
  S.Struct({ t: S.Literal("ready") }),
  S.Struct({ t: S.Literal("pong"), n: S.Int }),
  S.Struct({ t: S.Literal("stopped"), run: S.String, reason: S.Literals(["asked", "crashed"]) }),
  S.Struct({ t: S.Literal("page"), page: S.Int, body: S.String }),
  S.Struct({ t: S.Literal("shoot"), screens: S.Array(S.String), width: S.Int, height: S.Int }),
]);
export type ToCore = typeof ToCore.Type;
export type ToShell = typeof ToShell.Type;
