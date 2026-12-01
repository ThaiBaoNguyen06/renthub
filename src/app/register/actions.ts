"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp, hit, LIMITS } from "@/lib/rate-limit";
import { registerSchema } from "@/validators/auth";
import { registerUser } from "@/services/user-service";

export type RegisterState = {
  errors?: Partial<Record<string, string[]>>;
  // A code, not a sentence: the form picks the text in the visitor's language.
  code?: "RATE_LIMITED" | "EMAIL_TAKEN";
};

export async function registerAction(
  _prev: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  // Throttle mass sign-ups from one address (architecture §5). Counted only for valid forms.
  if (!(await hit(LIMITS.registerIp, clientIp((await headers()).get("x-forwarded-for"))))) {
    return { code: "RATE_LIMITED" };
  }

  const result = await registerUser(parsed.data);
  if (!result.ok) {
    return { code: "EMAIL_TAKEN" };
  }

  redirect("/login?registered=1");
}
