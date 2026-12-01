create extension if not exists pg_cron;

alter table public.items drop constraint if exists items_status_check;
alter table public.items
  add constraint items_status_check
  check (status in ('Open', 'Pending Claim', 'Returned', 'Archived'));

drop policy if exists "Anyone can browse item reports" on public.items;

create policy "Public can browse active reports"
  on public.items for select to anon
  using (status <> 'Archived');

create policy "Signed-in users and admins can browse reports"
  on public.items for select to authenticated
  using (status <> 'Archived' or (select public.is_admin()));

alter table public.items add column archive_after timestamptz;

update public.items
set archive_after = created_at + interval '30 days'
where archive_after is null;

alter table public.items
  alter column archive_after set default (now() + interval '30 days'),
  alter column archive_after set not null;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index messages_claim_id_created_at_idx
  on public.messages (claim_id, created_at);

alter table public.messages enable row level security;

grant select, insert on public.messages to authenticated;
grant usage on schema public to service_role;
grant all privileges on table public.messages to service_role;

create policy "Claimants and admins can read claim messages"
  on public.messages for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.claims
      where id = claim_id and claimant_id = (select auth.uid())
    )
  );

create policy "Claimants and admins can send claim messages"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.claims
      where id = claim_id
        and (claimant_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

alter publication supabase_realtime add table public.messages;

create or replace function public.archive_unclaimed_found_items()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  archived_count integer;
begin
  update public.items as item
  set status = 'Archived'
  where item.type = 'Found'
    and item.status = 'Open'
    and item.archive_after <= now()
    and not exists (
      select 1 from public.claims
      where item_id = item.id and status = 'pending'
    );

  get diagnostics archived_count = row_count;
  return archived_count;
end;
$$;

revoke all on function public.archive_unclaimed_found_items() from public, anon, authenticated;

create or replace function public.reset_archive_deadline_on_restore()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if old.status = 'Archived' and new.status = 'Open' then
    new.archive_after = now() + interval '30 days';
  end if;
  return new;
end;
$$;

create trigger on_item_restored
  before update of status on public.items
  for each row execute procedure public.reset_archive_deadline_on_restore();

select cron.schedule(
  'archive-unclaimed-found-items-hourly',
  '0 * * * *',
  'select public.archive_unclaimed_found_items();'
);
