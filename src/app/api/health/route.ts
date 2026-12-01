import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db/client";

// For uptime monitors: 200 when the app can reach the database, 503 when it can't.
// No details in the response (no versions, hosts or error messages).
export async function GET() {
  await connection(); // always run at request time, never cached
  const started = Date.now();
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
    ]);
    return Response.json({ status: "ok", db: "ok", ms: Date.now() - started }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
