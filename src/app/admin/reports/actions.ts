"use server";

import { refresh } from "next/cache";
import type { ActionState } from "@/components/action-button";
import type { ReportAction } from "@/domain/report";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { changeReportStatus } from "@/services/report-service";
import { reportActionSchema, reportIdSchema } from "@/validators/report";

export async function changeReportStatusAction(reportId: string, action: ReportAction): Promise<ActionState> {
  const admin = await requireRole("admin");
  const id = reportIdSchema.parse(reportId);
  const step = reportActionSchema.parse(action);
  try {
    await changeReportStatus(admin, id, step);
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}
