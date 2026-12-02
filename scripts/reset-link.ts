// One-time link to set a new password, for whoever operates the server. The only way for admin accounts (spec §8).
// Run: npm run user:reset-link admin@example.com [https://the-site.com]
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { issueResetToken, RESET_LINK_MINUTES } from "../src/db/password-reset";
import { users } from "../src/db/schema";

async function main() {
  const [email, site = process.env.NEXTAUTH_URL ?? "http://localhost:3000"] = process.argv.slice(2);
  if (!email) throw new Error("Usage: npm run user:reset-link <email> [site url]");
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
  try {
    const db = drizzle(sql);
    const [user] = await db.select({ id: users.id, role: users.role }).from(users)
      .where(and(eq(users.email, email.trim().toLowerCase()), eq(users.isActive, true))).limit(1);
    if (!user) throw new Error(`No active account with the email ${email}`);
    const token = await issueResetToken(db, user.id, null);
    console.log(`Link for ${email} (${user.role}), works once, for ${RESET_LINK_MINUTES} minutes:\n`);
    console.log(new URL(`/reset-password/${token}`, site).toString());
  } finally {
    await sql.end();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
