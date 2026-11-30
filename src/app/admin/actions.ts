"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAgent } from "@/services/user-service";
import { createAgentSchema } from "@/validators/auth";

export type CreateAgentState = {
  errors?: Partial<Record<string, string[]>>;
  success?: string;
};

export async function createAgentAction(_prev: CreateAgentState, formData: FormData): Promise<CreateAgentState> {
  // A Server Action is a public endpoint: check the role here too, not only on the page.
  const admin = await requireRole("admin");

  const parsed = createAgentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const result = await createAgent(admin, parsed.data);
  if (!result.ok) {
    return { errors: { email: ["Email này đã được sử dụng"] } };
  }

  refresh(); // re-render the page so the new agent shows in the list
  return { success: `Đã tạo tài khoản cho ${parsed.data.name}.` };
}
