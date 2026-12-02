import "server-only";
import { refresh } from "next/cache";
import type { z } from "zod";
import { requireRole, type CurrentUser } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import type { AdminState } from "./admin-form";

/** Every admin Server Action: role check → zod → service → message for the form. */
export async function runAdmin<T>(
  schema: z.ZodType<T>, formData: FormData, work: (admin: CurrentUser, input: T) => Promise<string>,
): Promise<AdminState> {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  try {
    const success = await work(admin, parsed.data);
    refresh();
    return { success };
  } catch (e) {
    return { message: toUserMessage(e) };
  }
}
