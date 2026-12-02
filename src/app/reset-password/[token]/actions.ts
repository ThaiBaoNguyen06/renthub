"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp } from "@/lib/rate-limit";
import { resetPassword } from "@/services/password-service";
import { resetPasswordSchema, resetTokenSchema } from "@/validators/auth";

export type ResetState = {
  errors?: Partial<Record<"password" | "confirm", string[]>>;
  code?: "invalid" | "rate_limited"; // the form picks the text in the visitor's language
};

/** No login here: the token is the proof. The account comes from the token, never from the form. */
export async function resetPasswordAction(rawToken: string, _prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = resetTokenSchema.safeParse(rawToken);
  if (!token.success) return { code: "invalid" };
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const result = await resetPassword(token.data, parsed.data.password, clientIp((await headers()).get("x-forwarded-for")));
  if (result !== "ok") return { code: result };
  redirect("/login?reset=1");
}
