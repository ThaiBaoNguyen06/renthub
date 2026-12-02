"use server";

import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { TAGS } from "@/lib/cache-tags";
import { toUserMessage } from "@/lib/errors";
import { resolveReport, saveReportNote, startReport, takeDownReportedListing } from "@/services/report-service";
import { reasonSchema, reportNoteSchema, reportOutcomeSchema } from "@/validators/admin";
import { reportIdSchema } from "@/validators/report";
import type { AdminState } from "../_components/admin-form";
import { runAdmin } from "../_components/run";

export async function startReportAction(reportId: string): Promise<AdminState> {
  const admin = await requireRole("admin");
  try {
    await startReport(admin, reportIdSchema.parse(reportId));
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}

export async function resolveReportAction(reportId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(reportOutcomeSchema, formData, async (admin, { outcome }) => {
    await resolveReport(admin, reportIdSchema.parse(reportId), outcome);
    return "Đã xong";
  });
}

export async function saveNoteAction(reportId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(reportNoteSchema, formData, async (admin, { note }) => {
    await saveReportNote(admin, reportIdSchema.parse(reportId), note);
    return "Đã lưu ghi chú";
  });
}

export async function takeDownAction(reportId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(reasonSchema, formData, async (admin, { reason }) => {
    const listingId = await takeDownReportedListing(admin, reportIdSchema.parse(reportId), reason);
    updateTag(TAGS.listings);
    updateTag(TAGS.listing(listingId));
    return "Đã gỡ tin";
  });
}
