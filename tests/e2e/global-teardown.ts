import { cleanup, sql } from "./db";

export default async function globalTeardown() {
  await cleanup();
  const db = sql();
  await db`delete from rate_limits`;
  await db.end();
}
