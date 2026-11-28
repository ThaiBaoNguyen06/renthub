import "dotenv/config";
import bcrypt from "bcryptjs";
import {drizzle} from "drizzle-orm/postgres-js";
import postgres from "postgres"; 
import {users} from "../src/db/schema";

if(process.env.NODE_ENV == "production") {
    throw new Error("Seeding is only allowed in production mode");
}
const password = process.env.SEED_PASSWORD;
if (!password || password.length < 8) {
  throw new Error("Set SEED_PASSWORD (8+ characters) in .env first.");
}

const seedUsers = [
  { name: "Admin RentHub", email: "admin@renthub.test", role: "admin" },
  { name: "Agent Một", email: "agent1@renthub.test", role: "agent" },
  { name: "Agent Hai", email: "agent2@renthub.test", role: "agent" },
  { name: "Chủ nhà Test", email: "host@renthub.test", role: "host" },
  { name: "Người thuê Test", email: "client@renthub.test", role: "client" },
] as const;

async function main(){
    const sql = postgres(process.env.DATABASE_URL!, {prepare:false, max:1});
    const db =  drizzle(sql);
    const passwordHash = await bcrypt.hash(password!, 12);
    const inserted = await db.insert(users).values(seedUsers.map((u) => ({...u, passwordHash}))).onConflictDoNothing({target: users.email}).returning({email: users.email, role: users.role})
console.log(`Seeded ${inserted.length} new user(s):`, inserted);
  await sql.end(); // đóng kết nối, nếu không script sẽ treo
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});