"use server";

import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { createResetLink, findAccountForReset } from "@/services/password-service";
import { resetEmailSchema } from "@/validators/auth";

export type FoundAccount = { name: string; email: string; phone: string | null; role: string };
export type FindResult = { account?: FoundAccount; error?: string };
export type LinkResult = { path?: string; error?: string };

export async function findAccountAction(email: string): Promise<FindResult> {
  const admin = await requireRole("admin");
  const parsed = resetEmailSchema.safeParse({ email });
  if (!parsed.success) return { error: "Email không hợp lệ" };
  try {
    const { name, email: found, phone, role } = await findAccountForReset(admin, parsed.data.email);
    return { account: { name, email: found, phone, role } };
  } catch (e) {
    return { error: toUserMessage(e) };
  }
}

/** Only the path: the page adds the address the admin is using (local, preview or live site). */
export async function createResetLinkAction(email: string): Promise<LinkResult> {
  const admin = await requireRole("admin");
  const parsed = resetEmailSchema.safeParse({ email });
  if (!parsed.success) return { error: "Email không hợp lệ" };
  try {
    return { path: `/reset-password/${await createResetLink(admin, parsed.data.email)}` };
  } catch (e) {
    return { error: toUserMessage(e) };
  }
}
