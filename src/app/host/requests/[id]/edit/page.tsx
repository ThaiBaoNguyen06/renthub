import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HostShell } from "@/app/host/_components/host-shell";
import { canEdit } from "@/domain/property-request";
import { requireRole } from "@/lib/auth";
import { getMyRequest, listWards } from "@/services/property-request-service";
import { requestIdSchema } from "@/validators/property-request";
import { updateRequestAction } from "../../actions";
import { RequestForm } from "../../request-form";

export const metadata: Metadata = { title: "Sửa hồ sơ", robots: { index: false } };

export default function EditRequestPage({ params }: PageProps<"/host/requests/[id]/edit">) {
  return (
    <HostShell title="Sửa hồ sơ" active="requests">
      <EditRequest params={params} />
    </HostShell>
  );
}

async function EditRequest({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("host");
  const id = requestIdSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const request = await getMyRequest(user, id.data);
  if (!request) notFound();
  if (!canEdit(request, user)) redirect(`/host/requests/${request.id}`);

  const wards = await listWards();
  const str = (v: number | string | null) => (v == null ? "" : String(v));
  const initial = {
    propertyType: request.propertyType,
    wardId: str(request.wardId),
    title: request.title,
    addressLine: request.addressLine,
    monthlyPrice: str(request.monthlyPrice),
    areaSqm: str(request.areaSqm),
    bedrooms: str(request.bedrooms),
    bathrooms: str(request.bathrooms),
    description: str(request.description),
    hostNotes: str(request.hostNotes),
    depositMonths: str(request.depositMonths),
    minLeaseMonths: str(request.minLeaseMonths),
    furnishing: str(request.furnishing),
    availableFrom: str(request.availableFrom),
    amenities: request.amenities.join(","),
    commissionOfferPercent: str(request.commissionOfferPercent),
  };

  return (
    <RequestForm
      action={updateRequestAction.bind(null, request.id)}
      wards={wards}
      initial={initial}
      submitLabel="Lưu thay đổi"
      cancelHref={`/host/requests/${request.id}`}
    />
  );
}
