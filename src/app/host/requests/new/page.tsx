import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth";
import { listWards } from "@/services/property-request-service";
import { createRequestAction } from "../actions";
import { RequestForm } from "../request-form";

export const metadata: Metadata = { title: "Gửi hồ sơ nhà", robots: { index: false } };

export default function NewRequestPage() {
  return (
    <DashboardShell title="Gửi hồ sơ nhà">
      <NewRequest />
    </DashboardShell>
  );
}

async function NewRequest() {
  await requireRole("host");
  const wards = await listWards();
  return <RequestForm action={createRequestAction} wards={wards} submitLabel="Gửi hồ sơ" cancelHref="/host" />;
}
