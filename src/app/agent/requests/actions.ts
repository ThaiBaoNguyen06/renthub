"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import {
  approveRequest,
  claimRequest,
  rejectRequest,
  requestChanges,
  updateAgentNotes,
} from "@/services/property-request-service";
import { commissionSchema } from "@/validators/commission";
import { agentNotesSchema, reasonSchema, requestIdSchema } from "@/validators/property-request";

type ButtonState = { message?: string };
export type ClaimState = { error?: string; value?: string };
export type FormState = { error?: string; success?: string };

function parseId(requestId: string) {
  const id = requestIdSchema.safeParse(requestId);
  if (!id.success) throw new Error("Invalid request id");
  return id.data;
}

/** Claim from the queue. Two agents at once: the service lets exactly one win. */
export async function claimRequestAction(requestId: string, _prev: ClaimState, formData: FormData): Promise<ClaimState> {
  const agent = await requireRole("agent");
  const id = parseId(requestId);
  const value = String(formData.get("commissionAmount") ?? "");
  const parsed = commissionSchema.safeParse(value);
  if (!parsed.success) return { error: parsed.error.issues[0].message, value };
  try {
    await claimRequest(agent, id, parsed.data);
  } catch (e) {
    return { error: toUserMessage(e), value };
  }
  redirect(`/agent/requests/${id}`);
}

export async function approveRequestAction(requestId: string): Promise<ButtonState> {
  const agent = await requireRole("agent");
  try {
    await approveRequest(agent, parseId(requestId));
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}

async function withReason(
  requestId: string,
  formData: FormData,
  run: (agent: Awaited<ReturnType<typeof requireRole>>, id: string, reason: string) => Promise<void>,
): Promise<FormState> {
  const agent = await requireRole("agent");
  const parsed = reasonSchema.safeParse({ reason: formData.get("reason") });
  if (!parsed.success) return { error: z.flattenError(parsed.error).fieldErrors.reason?.[0] };
  try {
    await run(agent, parseId(requestId), parsed.data.reason);
  } catch (e) {
    return { error: toUserMessage(e) };
  }
  refresh();
  return {};
}

export async function requestChangesAction(requestId: string, _prev: FormState, formData: FormData) {
  return withReason(requestId, formData, requestChanges);
}

export async function rejectRequestAction(requestId: string, _prev: FormState, formData: FormData) {
  return withReason(requestId, formData, rejectRequest);
}

export async function saveAgentNotesAction(requestId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const agent = await requireRole("agent");
  const parsed = agentNotesSchema.safeParse({ agentNotes: formData.get("agentNotes") });
  if (!parsed.success) return { error: z.flattenError(parsed.error).fieldErrors.agentNotes?.[0] };
  try {
    await updateAgentNotes(agent, parseId(requestId), parsed.data.agentNotes);
  } catch (e) {
    return { error: toUserMessage(e) };
  }
  refresh(); // the form resets to its default value after saving: it must be the new text
  return { success: "Đã lưu ghi chú" };
}
