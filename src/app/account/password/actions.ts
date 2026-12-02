"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { changePassword } from "@/services/password-service";
import { changePasswordSchema } from "@/validators/auth";

export type ChangePasswordState = {
  ok?: boolean;
  errors?: Partial<Record<"current" | "password" | "confirm", string[]>>;
  message?: string;
};

export async function changePasswordAction(input: { current: string; password: string; confirm: string }): Promise<ChangePasswordState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };
  try {
    await changePassword(user, parsed.data.current, parsed.data.password);
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  return { ok: true };
}
