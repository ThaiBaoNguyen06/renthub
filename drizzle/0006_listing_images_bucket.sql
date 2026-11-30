-- Supabase Storage bucket for listing photos (docs/database.md → "Photo storage").
-- Public read: listing photos are public anyway and are served from the CDN.
-- No storage.objects policies: only our server (secret key) creates signed upload URLs,
-- and the bucket itself rejects other file types and files over 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
