import "server-only";
import postgres from "postgres";
import {drizzle} from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {sql?: ReturnType<typeof postgres>};
const sql = globalForDb.sql ?? postgres(process.env.DATABASE_URL!, {
  prepare: false, // required by the Supabase transaction pooler (port 6543)
  max: 20, // per process. Vercel builds use 1 worker for ~40 pages; with 5 the prerender ran out of connections and "use cache" timed out
  max_pipeline: 1, // one query at a time per connection: through the transaction pooler, pipelined queries hang forever
  idle_timeout: 20,
});

if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;

export const db = drizzle(sql, { schema });