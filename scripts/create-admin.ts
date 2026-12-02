// Creates the first admin of a new database, for whoever operates the server. Nobody knows its password:
// set one with the link from `npm run user:reset-link <email> <site url>`.
// Run: npm run user:create-admin admin@example.com "Full name"
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { z } from "zod";
import { users } from "../src/db/schema";

async function main() {
  const input = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    name: z.string().trim().min(2).max(100),
  }).safeParse({ email: process.argv[2], name: process.argv[3] });
  if (!input.success) throw new Error('Usage: npm run user:create-admin <email> "<full name>"');

  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
  try {
    const passwordHash = await bcrypt.hash(randomBytes(32).toString("base64url"), 12);
    const [created] = await drizzle(sql).insert(users).values({ ...input.data, passwordHash, role: "admin" })
      .onConflictDoNothing({ target: users.email }).returning({ email: users.email });
    if (!created) throw new Error(`${input.data.email} already has an account`);
    console.log(`Created admin ${created.email}. Next: npm run user:reset-link ${created.email} <site url>`);
  } finally {
    await sql.end();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
