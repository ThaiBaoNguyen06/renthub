// Direct DB access for E2E setup and cleanup only (never used by the app).
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

export const E2E_DOMAIN = "e2e.renthub.test";
export const E2E_TAG = "[E2E]";
export const PASSWORD = process.env.SEED_PASSWORD ?? "";

export function assertLocal(baseURL: string) {
  const host = new URL(baseURL).hostname;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
    throw new Error(`E2E tests only run against localhost (got ${host}): they write to the database`);
  }
  if (!PASSWORD) throw new Error("Set SEED_PASSWORD in .env (password of the seeded test accounts)");
}

export const sql = () => postgres(process.env.DATABASE_URL!, { prepare: false, max: 2 });

/** Deletes everything the E2E specs created: users @e2e.renthub.test and [E2E] requests, with their data. */
export async function cleanup() {
  const db = sql();
  try {
    const requests = await db<{ id: string }[]>`
      select id from property_requests
      where title like ${E2E_TAG + "%"} or host_id in (select id from users where email like ${"%@" + E2E_DOMAIN})`;
    const requestIds = requests.map((r) => r.id);
    const listings = requestIds.length
      ? await db<{ id: string }[]>`select id from listings where property_request_id in ${db(requestIds)}`
      : [];
    const listingIds = listings.map((l) => l.id);

    if (listingIds.length) {
      const images = await db<{ storage_path: string }[]>`select storage_path from listing_images where listing_id in ${db(listingIds)}`;
      if (images.length && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) {
        const storage = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
          auth: { persistSession: false },
        }).storage.from("listing-images");
        await storage.remove(images.map((i) => i.storage_path));
      }
    }

    await db.begin(async (tx) => {
      await tx`delete from enquiries where client_id in (select id from users where email like ${"%@" + E2E_DOMAIN})`;
      await tx`delete from notifications where target_id in (select r.id from reports r join users u on u.id = r.reporter_id where u.email like ${"%@" + E2E_DOMAIN})`;
      await tx`delete from reports where reporter_id in (select id from users where email like ${"%@" + E2E_DOMAIN})`;
      await tx`delete from saved_listings where client_id in (select id from users where email like ${"%@" + E2E_DOMAIN})`;
      if (listingIds.length) {
        await tx`delete from enquiries where listing_id in ${tx(listingIds)}`;
        await tx`delete from saved_listings where listing_id in ${tx(listingIds)}`;
        await tx`delete from listing_images where listing_id in ${tx(listingIds)}`;
        await tx`delete from listings where id in ${tx(listingIds)}`;
      }
      if (requestIds.length) {
        await tx`delete from property_request_status_history where request_id in ${tx(requestIds)}`;
        await tx`delete from notifications where target_id in ${tx(requestIds)}`; // agents' "new request"; the rest goes with the users
        await tx`delete from property_requests where id in ${tx(requestIds)}`;
      }
      await tx`delete from users where email like ${"%@" + E2E_DOMAIN}`;
    });
  } finally {
    await db.end();
  }
}
