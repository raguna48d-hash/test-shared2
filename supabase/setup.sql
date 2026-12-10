-- Create the public shared-cutouts Storage bucket with a 5 MB image/png limit.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shared-cutouts', 'shared-cutouts', true, 5242880, array['image/png'])
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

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
