insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-photos',
  'item-photos',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-photos',
  'chat-photos',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

grant select, insert, delete on storage.objects to authenticated;
grant select on storage.objects to anon;

drop policy if exists "Anyone can view item photos" on storage.objects;
create policy "Anyone can view item photos"
  on storage.objects for select to public
  using (bucket_id = 'item-photos');

drop policy if exists "Users can upload their own item photos" on storage.objects;
create policy "Users can upload their own item photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own item photos" on storage.objects;
create policy "Users can delete their own item photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Claim participants can view chat photos" on storage.objects;
create policy "Claim participants can view chat photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chat-photos'
    and not (select public.is_admin())
    and exists (
      select 1
      from public.claims as claim_row
      where claim_row.id::text = (storage.foldername(name))[1]
        and (
          claim_row.claimant_id = (select auth.uid())
          or exists (
            select 1
            from public.items as item_row
            where item_row.id = claim_row.item_id
              and item_row.created_by = (select auth.uid())
          )
        )
    )
  );

drop policy if exists "Claim participants can upload chat photos" on storage.objects;
create policy "Claim participants can upload chat photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-photos'
    and not (select public.is_admin())
    and exists (
      select 1
      from public.claims as claim_row
      where claim_row.id::text = (storage.foldername(name))[1]
        and (
          claim_row.claimant_id = (select auth.uid())
          or exists (
            select 1
            from public.items as item_row
            where item_row.id = claim_row.item_id
              and item_row.created_by = (select auth.uid())
          )
        )
    )
  );

drop policy if exists "Claim participants can delete chat photos" on storage.objects;
create policy "Claim participants can delete chat photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chat-photos'
    and not (select public.is_admin())
    and exists (
      select 1
      from public.claims as claim_row
      where claim_row.id::text = (storage.foldername(name))[1]
        and (
          claim_row.claimant_id = (select auth.uid())
          or exists (
            select 1
            from public.items as item_row
            where item_row.id = claim_row.item_id
              and item_row.created_by = (select auth.uid())
          )
        )
    )
  );

alter table public.messages
  add column image_path text;

alter table public.messages
  alter column body drop not null;

alter table public.messages
  drop constraint if exists messages_body_check;

alter table public.messages
  add constraint messages_body_or_image_check
  check (
    (body is not null and char_length(body) between 1 and 2000)
    or (image_path is not null and (body is null or char_length(body) <= 2000))
  );

alter table public.messages
  add constraint messages_image_path_claim_check
  check (image_path is null or image_path like claim_id::text || '/%');
