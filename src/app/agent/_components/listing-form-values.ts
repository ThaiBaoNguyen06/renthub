import type { getListingForAgent } from "@/services/listing-service";

export type AgentListing = NonNullable<Awaited<ReturnType<typeof getListingForAgent>>>;

/** A listing as the plain strings <ListingForm> starts from. */
export function listingFormValues(l: AgentListing): Record<string, string> {
  return {
    propertyType: l.propertyType,
    wardId: String(l.wardId),
    title: l.title,
    street: l.street ?? "",
    monthlyPrice: String(l.monthlyPrice),
    areaSqm: l.areaSqm?.toString() ?? "",
    bedrooms: l.bedrooms?.toString() ?? "",
    bathrooms: l.bathrooms?.toString() ?? "",
    description: l.description ?? "",
    depositMonths: l.depositMonths?.toString() ?? "",
    minLeaseMonths: l.minLeaseMonths?.toString() ?? "",
    furnishing: l.furnishing ?? "",
    availableFrom: l.availableFrom ?? "",
    electricityPrice: l.electricityPrice?.toString() ?? "",
    waterPrice: l.waterPrice?.toString() ?? "",
    waterUnit: l.waterUnit,
    managementFee: l.managementFee?.toString() ?? "",
    amenities: l.amenities.join(","),
  };
}
