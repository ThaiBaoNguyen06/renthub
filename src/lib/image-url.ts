// Public URL of a listing photo. Safe on client and server (no secret involved).
// The bucket is public, so photos are served straight from Supabase's CDN.
const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-images`;

export function listingImageUrl(storagePath: string) {
  return `${BASE}/${storagePath}`;
}
