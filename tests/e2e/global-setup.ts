import type { FullConfig } from "@playwright/test";
import { assertLocal, cleanup, sql } from "./db";

export default async function globalSetup(config: FullConfig) {
  assertLocal(config.projects[0].use.baseURL!);
  await cleanup(); // leftovers from an interrupted run
  // Locally every request has the same "unknown" IP, so earlier runs may have used up the
  // login/register limits. Dev database only (assertLocal above).
  const db = sql();
  await db`delete from rate_limits`;
  await db.end();
}
