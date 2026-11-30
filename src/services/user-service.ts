import "server-only";
import bcrypt from "bcryptjs";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import type { CurrentUser, Role } from "@/lib/auth";
import type { CreateAgentInput, RegisterInput } from "@/validators/auth";

type NewUser = { name: string; email: string; phone: string; password: string; role: Role };

/** Shared by register and create-agent: hash the password, insert, detect a taken email. */
async function insertUser(input: NewUser) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const [created] = await db
    .insert(users)
    .values({
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      passwordHash,
      role: input.role,
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });

  if (!created) return { ok: false as const, error: "EMAIL_TAKEN" as const };
  return { ok: true as const, userId: created.id };
}

/** Self-registration: role is host or client (already limited by zod). */
export function registerUser(input: RegisterInput) {
  return insertUser(input);
}

/** Admin creates an Agent. The role is set here, never taken from the form. */
export function createAgent(actor: CurrentUser, input: CreateAgentInput) {
  if (actor.role !== "admin") throw new Error("FORBIDDEN"); // second check, in case a caller forgets requireRole
  return insertUser({ ...input, role: "agent" });
}

export function listAgents() {
  return db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, isActive: users.isActive })
    .from(users)
    .where(eq(users.role, "agent"))
    .orderBy(asc(users.createdAt));
}
