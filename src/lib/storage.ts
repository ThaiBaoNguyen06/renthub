import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase Storage adapter (docs/architecture.md §7). Only this file talks to Storage.
// The secret key bypasses Storage policies, so it must never reach the browser:
// "server-only" makes importing this file from a client component a build error.

export const LISTING_BUCKET = "listing-images";

/** Same limits as the bucket itself (drizzle/0006): checked here for a friendly message. */
export const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES_PER_LISTING = 15;

let client: SupabaseClient | undefined;

function storage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env");
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client.storage.from(LISTING_BUCKET);
}

/** A one-time URL the browser can PUT one file to (valid for 2 hours, Supabase default). */
export async function createSignedUpload(path: string) {
  const { data, error } = await storage().createSignedUploadUrl(path);
  if (error) throw new Error(`Storage: cannot create upload URL (${error.message})`);
  return { url: data.signedUrl, path: data.path };
}

/** For small files the server has already checked (profile pictures). */
export async function uploadFile(path: string, bytes: Uint8Array, contentType: string) {
  const { error } = await storage().upload(path, bytes, { contentType, cacheControl: "31536000" }); // a new file gets a new path
  if (error) throw new Error(`Storage: cannot upload (${error.message})`);
}

/** Does the file exist in the bucket? (The browser says it uploaded; we check.) */
export async function fileExists(path: string) {
  const { data, error } = await storage().exists(path);
  if (error) return false;
  return data;
}

export async function removeFiles(paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await storage().remove(paths);
  if (error) console.error(JSON.stringify({ event: "storage_remove_failed", paths, message: error.message }));
}
