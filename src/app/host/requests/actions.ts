"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import {
  cancelRequest,
  createRequest,
  resubmitRequest,
  updateRequest,
} from "@/services/property-request-service";
import { propertyRequestSchema, requestIdSchema } from "@/validators/property-request";

export type RequestFormState = {
  errors?: Partial<Record<string, string[]>>;
  message?: string;
  values?: Record<string, string>; // what the user typed, so the form keeps it after an error
};

type ButtonState = { message?: string };

function formValues(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  return values;
}

/** Checkboxes repeat the "amenities" key once per ticked box; formValues keeps only the last one. */
function parseRequest(formData: FormData) {
  const amenities = formData.getAll("amenities").filter((v): v is string => typeof v === "string");
  const values = { ...formValues(formData), amenities: amenities.join(",") };
  return { values, parsed: propertyRequestSchema.safeParse({ ...values, amenities }) };
}

function parseId(requestId: string) {
  const id = requestIdSchema.safeParse(requestId);
  if (!id.success) throw new Error("Invalid request id");
  return id.data;
}

export async function createRequestAction(_prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  const host = await requireRole("host");
  const { values, parsed } = parseRequest(formData);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

  let id: string;
  try {
    id = await createRequest(host, parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  redirect(`/host/requests/${id}`); // outside try: redirect() works by throwing
}

export async function updateRequestAction(
  requestId: string,
  _prev: RequestFormState,
  formData: FormData,
): Promise<RequestFormState> {
  const host = await requireRole("host");
  const id = parseId(requestId);
  const { values, parsed } = parseRequest(formData);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

  try {
    await updateRequest(host, id, parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  redirect(`/host/requests/${id}`);
}

// Used with useActionState; the previous state isn't needed, so the parameter is omitted.
export async function cancelRequestAction(requestId: string): Promise<ButtonState> {
  const host = await requireRole("host");
  try {
    await cancelRequest(host, parseId(requestId));
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}

export async function resubmitRequestAction(requestId: string): Promise<ButtonState> {
  const host = await requireRole("host");
  try {
    await resubmitRequest(host, parseId(requestId));
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}
