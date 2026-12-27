// アプリ側: 普通の Convex の書き方（convex/_generated/api.d.ts と同じ作り）
import type { ApiFromModules, FilterApi, FunctionReference, FunctionReturnType } from "convex/server";
import { defineSchema, defineTable, queryGeneric, mutationGeneric } from "convex/server"; import type { DataModelFromSchemaDefinition, QueryBuilder, MutationBuilder } from "convex/server"; import { v } from "convex/values";
const schema = defineSchema({ rooms: defineTable({ name: v.string(), price: v.number() }), bookings: defineTable({ room: v.id("rooms"), guest: v.string(), email: v.optional(v.string()), date: v.string(), people: v.number(), status: v.union(v.literal("confirmed"), v.literal("cancelled")) }) });
type DM = DataModelFromSchemaDefinition<typeof schema>; const query = queryGeneric as QueryBuilder<DM, "public">, mutation = mutationGeneric as MutationBuilder<DM, "public">;
const bookings = { list: query({ args: { status: v.optional(v.string()) }, handler: async (ctx) => { const rows = await ctx.db.query("bookings").collect(); return Promise.all(rows.map(async (b) => ({ ...b, room: await ctx.db.get(b.room) }))); } }), get: query({ args: { id: v.id("bookings") }, handler: async (ctx, { id }) => ctx.db.get(id) }), cancel: mutation({ args: { id: v.id("bookings") }, handler: async () => {} }) };
type Api = FilterApi<ApiFromModules<{ bookings: typeof bookings }>, FunctionReference<any, "public">>;
type Q<M> = { [K in keyof M as M[K] extends FunctionReference<"query", any> ? K : never]: FunctionReturnType<Extract<M[K], FunctionReference<any, any>>> };
export declare const reads: { [M in keyof Api]: Q<Api[M]> };
