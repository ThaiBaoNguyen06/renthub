"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp, hit, LIMITS } from "@/lib/rate-limit";
import { registerSchema } from "@/validators/auth";
import { registerUser } from "@/services/user-service";

export type RegisterState = {
  errors?: Partial<Record<string, string[]>>;
  message?: string;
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
    return { message: "Bạn đã đăng ký quá nhiều lần. Vui lòng thử lại sau một giờ." };
  }

  const result = await registerUser(parsed.data);
  if (!result.ok) {
    return { errors: { email: ["Email này đã được sử dụng"] } };
  }

  redirect("/login?registered=1");
}
