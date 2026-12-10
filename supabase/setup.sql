-- Create the shared-cutouts Storage bucket in the Dashboard before running this file:
-- Public bucket, 5 MB file limit, allowed MIME type image/png.

create table if not exists public.shared_cutouts (
  id uuid primary key default gen_random_uuid(),
  object_path text not null unique,
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.shared_cutouts enable row level security;
grant usage on schema public to anon, authenticated;
revoke all on table public.shared_cutouts from anon, authenticated;
grant select (id, object_path, created_at) on table public.shared_cutouts to anon, authenticated;
grant insert (object_path, owner_id) on table public.shared_cutouts to authenticated;

drop policy if exists "Anyone can view shared cutout records" on public.shared_cutouts;
create policy "Anyone can view shared cutout records"
on public.shared_cutouts
for select
to anon, authenticated
using (true);

drop policy if exists "Users can register their own shared cutouts" on public.shared_cutouts;
create policy "Users can register their own shared cutouts"
on public.shared_cutouts
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and split_part(object_path, '/', 1) = (select auth.uid()::text)
);

drop policy if exists "Users can upload to their own shared folder" on storage.objects;
create policy "Users can upload to their own shared folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'shared-cutouts'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "Users can inspect their own shared folder" on storage.objects;
create policy "Users can inspect their own shared folder"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'shared-cutouts'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "Users can remove their own shared files" on storage.objects;
create policy "Users can remove their own shared files"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'shared-cutouts'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
