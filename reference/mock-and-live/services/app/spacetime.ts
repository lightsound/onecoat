// spacetime generate が作る module_bindings と同じ作り
import { DbConnectionBuilder, DbConnectionImpl, convertToAccessorMap, procedureSchema, procedures, reducerSchema, reducers, schema, t, table } from "spacetimedb";
import { makeQueryBuilder } from "spacetimedb";
export const Status = t.enum("Status", { Confirmed: t.unit(), Cancelled: t.unit() });
const S = schema({
  room: table({ name: "room", indexes: [], constraints: [] }, t.row({ id: t.u64().primaryKey(), name: t.string(), price: t.u32() })),
  booking: table({ name: "booking", indexes: [], constraints: [] }, t.row({ id: t.u64().primaryKey(), roomId: t.u64().name("room_id"), guest: t.string(), email: t.option(t.string()), people: t.u32(), owner: t.identity(), createdAt: t.timestamp().name("created_at"), status: Status })),
});
const R = reducers(reducerSchema("cancel_booking", { id: t.u64() })), P = procedures(procedureSchema("send_mail", { id: t.u64() }, t.string()));
export const REMOTE = { versionInfo: { cliVersion: "2.19.0" as const }, tables: S.schemaType.tables, reducers: R.reducersType.reducers, ...P };
export class DbConnection extends (DbConnectionImpl as any) { static builder = () => new (DbConnectionBuilder as any)(REMOTE, (c: any) => new DbConnection(c)); }
