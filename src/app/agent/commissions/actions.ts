"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { saveCommission, setCommissionReceived } from "@/services/commission-service";
import { commissionSchema } from "@/validators/commission";
import { requestIdSchema } from "@/validators/property-request";

export type CommissionState = { error?: string; success?: string; value?: string };

export async function saveCommissionAction(requestId: string, _prev: CommissionState, formData: FormData): Promise<CommissionState> {
  const agent = await requireRole("agent");
  const value = String(formData.get("commissionAmount") ?? "");
  const parsed = commissionSchema.safeParse(value);
  if (!parsed.success) return { error: parsed.error.issues[0].message, value };
  try {
    await saveCommission(agent, requestIdSchema.parse(requestId), parsed.data);
  } catch (e) {
    return { error: toUserMessage(e), value };
  }
  refresh();
  return { success: "Đã lưu" };
}

export async function setCommissionReceivedAction(requestId: string, received: boolean): Promise<{ message?: string }> {
  const agent = await requireRole("agent");
  try {
    await setCommissionReceived(agent, requestIdSchema.parse(requestId), received === true);
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}
