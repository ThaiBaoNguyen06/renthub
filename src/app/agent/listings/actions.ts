"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ListingAction } from "@/domain/listing";
import { requireRole } from "@/lib/auth";
import { TAGS } from "@/lib/cache-tags";
import { toUserMessage } from "@/lib/errors";
import {
  changeListingStatus,
  confirmImage,
  createListingFromRequest,
  deleteImage,
  reorderImages,
  requestImageUpload,
  updateListing,
} from "@/services/listing-service";
import { imageOrderSchema, listingIdSchema, listingSchema, uploadRequestSchema } from "@/validators/listing";
import { requestIdSchema } from "@/validators/property-request";

export type ListingFormState = {
  errors?: Partial<Record<string, string[]>>;
  message?: string;
  success?: string;
  values?: Record<string, string>;
};

type Result = { error?: string };

function parseId(listingId: string) {
  const id = listingIdSchema.safeParse(listingId);
  if (!id.success) throw new Error("Invalid listing id");
  return id.data;
}

function formValues(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  return values;
}

/** From an approved request: create the draft and go straight to the editor. */
export async function createListingAction(requestId: string): Promise<{ message?: string }> {
  const agent = await requireRole("agent");
  const id = requestIdSchema.safeParse(requestId);
  if (!id.success) throw new Error("Invalid request id");
  let listingId: string;
  try {
    listingId = await createListingFromRequest(agent, id.data);
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  redirect(`/agent/listings/${listingId}`);
}

export async function updateListingAction(listingId: string, _prev: ListingFormState, formData: FormData): Promise<ListingFormState> {
  const agent = await requireRole("agent");
  const values = formValues(formData);
  // Checkboxes repeat the "amenities" key once per ticked box; formValues keeps only the last one.
  const amenities = formData.getAll("amenities").filter((v): v is string => typeof v === "string");
  values.amenities = amenities.join(",");
  const parsed = listingSchema.safeParse({ ...values, amenities });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  try {
    await updateListing(agent, parseId(listingId), parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  refresh();
  return { success: "Đã lưu thay đổi", values };
}

export async function changeListingStatusAction(listingId: string, action: ListingAction): Promise<{ message?: string }> {
  const agent = await requireRole("agent");
  if (!["publish", "archive", "reopen"].includes(action)) throw new Error("Invalid action");
  try {
    await changeListingStatus(agent, parseId(listingId), action);
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  // Publish / archive / reopen change what the public sees: home, search, ward pages,
  // similar listings, sitemap ("listings") and this listing's own page. Edits and photo
  // changes only happen on drafts, which are never public, so they need no invalidation.
  updateTag(TAGS.listings);
  updateTag(TAGS.listing(listingId));
  refresh();
  return {};
}

// ---------- Photos: called from the photo manager, one file at a time ----------

export async function requestUploadAction(listingId: string, file: { contentType: string; size: number }) {
  const agent = await requireRole("agent");
  const parsed = uploadRequestSchema.safeParse(file);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    return await requestImageUpload(agent, parseId(listingId), parsed.data.contentType);
  } catch (e) {
    return { error: toUserMessage(e) };
  }
}

export async function confirmUploadAction(listingId: string, path: string): Promise<Result> {
  const agent = await requireRole("agent");
  try {
    await confirmImage(agent, parseId(listingId), z.string().max(200).parse(path));
  } catch (e) {
    return { error: toUserMessage(e) };
  }
  refresh();
  return {};
}

export async function deleteImageAction(listingId: string, imageId: string): Promise<Result> {
  const agent = await requireRole("agent");
  try {
    await deleteImage(agent, parseId(listingId), z.uuid().parse(imageId));
  } catch (e) {
    return { error: toUserMessage(e) };
  }
  refresh();
  return {};
}

export async function reorderImagesAction(listingId: string, imageIds: string[]): Promise<Result> {
  const agent = await requireRole("agent");
  const ids = imageOrderSchema.safeParse(imageIds);
  if (!ids.success) return { error: "Danh sách ảnh không hợp lệ" };
  try {
    await reorderImages(agent, parseId(listingId), ids.data);
  } catch (e) {
    return { error: toUserMessage(e) };
  }
  refresh();
  return {};
}
