alter table public.items
  add column review_status text not null default 'approved',
  add column reviewed_by uuid references public.profiles (id) on delete set null,
  add column reviewed_at timestamptz,
  add column rejection_reason text;

alter table public.items alter column review_status set default 'pending';

alter table public.items
  add constraint items_review_status_check
  check (review_status in ('pending', 'approved', 'rejected'));

alter table public.claims
  add column remarks text,
  add column reviewed_by uuid references public.profiles (id) on delete set null,
  add column reviewed_at timestamptz;

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_logs_created_at_idx on public.activity_logs (created_at desc);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  entity_type text not null,
  entity_id uuid not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_recipient_created_at_idx
  on public.notifications (recipient_id, created_at desc);

alter publication supabase_realtime add table public.notifications;

alter table public.activity_logs enable row level security;
alter table public.notifications enable row level security;

grant select on public.activity_logs to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "Admins can read activity logs"
  on public.activity_logs for select to authenticated
  using ((select public.is_admin()));

create policy "Users can read their notifications"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy "Users can mark their notifications as read"
  on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

drop policy if exists "Public can browse active reports" on public.items;
drop policy if exists "Signed-in users and admins can browse reports" on public.items;
drop policy if exists "Signed-in users can create reports for themselves" on public.items;

create policy "Public can browse approved active reports"
  on public.items for select to anon
  using (review_status = 'approved' and status <> 'Archived');

create policy "Users can browse approved reports and their own reports"
  on public.items for select to authenticated
  using (
    (review_status = 'approved' and status <> 'Archived')
    or created_by = (select auth.uid())
    or (select public.is_admin())
  );

create policy "Users can submit reports for review"
  on public.items for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'Open'
    and review_status = 'pending'
  );

drop policy if exists "Signed-in users can claim open found items" on public.claims;

create policy "Users can claim approved open found items"
  on public.claims for insert to authenticated
  with check (
    claimant_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.items
      where id = item_id
        and type = 'Found'
        and status = 'Open'
        and review_status = 'approved'
        and created_by is distinct from (select auth.uid())
    )
  );

create or replace function public.set_item_review_metadata()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.review_status is distinct from old.review_status then
    new.reviewed_by = auth.uid();
    new.reviewed_at = now();
    if new.review_status <> 'rejected' then
      new.rejection_reason = null;
    end if;
  end if;
  return new;
end;
$$;

create trigger on_item_review_metadata_changed
  before update of review_status on public.items
  for each row execute procedure public.set_item_review_metadata();

create or replace function public.record_item_activity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  admin_profile record;
begin
  if tg_op = 'INSERT' then
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'report.submitted',
      'item',
      new.id,
      jsonb_build_object('title', new.title, 'type', new.type)
    );

    for admin_profile in
      select id from public.profiles where role = 'admin'
    loop
      insert into public.notifications (recipient_id, title, message, entity_type, entity_id)
      values (
        admin_profile.id,
        'Report needs review',
        format('A new %s report, "%s", is waiting for review.', lower(new.type), new.title),
        'item',
        new.id
      );
    end loop;
  else
    if new.review_status is distinct from old.review_status then
      insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
      values (
        auth.uid(),
        'report.' || new.review_status,
        'item',
        new.id,
        jsonb_build_object('title', new.title, 'reason', new.rejection_reason)
      );

      if new.created_by is not null then
        insert into public.notifications (recipient_id, title, message, entity_type, entity_id)
        values (
          new.created_by,
          case new.review_status
            when 'approved' then 'Report approved'
            else 'Report rejected'
          end,
          case new.review_status
            when 'approved' then format('Your report, "%s", is now visible in Browse.', new.title)
            else format('Your report, "%s", was rejected. Reason: %s', new.title, coalesce(new.rejection_reason, 'No reason provided.'))
          end,
          'item',
          new.id
        );
      end if;
    end if;

    if new.status is distinct from old.status then
      insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
      values (
        auth.uid(),
        'item.status_changed',
        'item',
        new.id,
        jsonb_build_object('title', new.title, 'status', new.status)
      );
    end if;
  end if;

  return new;
end;
$$;

create trigger on_item_activity
  after insert or update of review_status, status on public.items
  for each row execute procedure public.record_item_activity();

create or replace function public.record_claim_activity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  item_title text;
  admin_profile record;
begin
  select title into item_title
  from public.items
  where id = new.item_id;

  if tg_op = 'INSERT' then
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'claim.submitted',
      'claim',
      new.id,
      jsonb_build_object('item_title', item_title)
    );

    for admin_profile in
      select id from public.profiles where role = 'admin'
    loop
      insert into public.notifications (recipient_id, title, message, entity_type, entity_id)
      values (
        admin_profile.id,
        'Claim needs review',
        format('A new claim for "%s" is waiting for review.', coalesce(item_title, 'an item')),
        'claim',
        new.id
      );
    end loop;
  elsif new.status is distinct from old.status then
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'claim.' || new.status,
      'claim',
      new.id,
      jsonb_build_object('item_title', item_title, 'remarks', new.remarks)
    );

    insert into public.notifications (recipient_id, title, message, entity_type, entity_id)
    values (
      new.claimant_id,
      case new.status
        when 'approved' then 'Claim approved'
        else 'Claim rejected'
      end,
      case new.status
        when 'approved' then format('Your claim for "%s" was approved.', coalesce(item_title, 'the item'))
        else format('Your claim for "%s" was rejected. %s', coalesce(item_title, 'the item'), coalesce(new.remarks, ''))
      end,
      'claim',
      new.id
    );
  end if;

  return new;
end;
$$;

create trigger on_claim_activity
  after insert or update of status on public.claims
  for each row execute procedure public.record_claim_activity();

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
    and item.review_status = 'approved'
    and item.archive_after <= now()
    and not exists (
      select 1 from public.claims
      where item_id = item.id and status = 'pending'
    );

  get diagnostics archived_count = row_count;
  return archived_count;
end;
$$;

create or replace function public.admin_resolve_claim(
  p_claim_id uuid,
  p_status text,
  p_remarks text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  target_claim public.claims%rowtype;
  target_item_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can resolve claims'
      using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('approved', 'rejected') then
    raise exception 'Claim status must be approved or rejected'
      using errcode = '22023';
  end if;

  select item_id into target_item_id
  from public.claims
  where id = p_claim_id;

  if not found then
    raise exception 'Claim not found' using errcode = 'P0002';
  end if;

  perform 1
  from public.items
  where id = target_item_id
  for update;

  select * into target_claim
  from public.claims
  where id = p_claim_id
  for update;

  if not found then
    raise exception 'Claim not found' using errcode = 'P0002';
  end if;

  if target_claim.status <> 'pending' then
    raise exception 'Only pending claims can be resolved'
      using errcode = '22023';
  end if;

  update public.claims
  set status = p_status,
      remarks = nullif(trim(p_remarks), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_claim_id;

  if p_status = 'approved' then
    update public.claims
    set status = 'rejected',
        remarks = coalesce(remarks, 'Another claim was approved for this item.'),
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where item_id = target_claim.item_id
      and id <> p_claim_id
      and status = 'pending';

    update public.items
    set status = 'Returned'
    where id = target_claim.item_id;
  end if;
end;
$$;

revoke all on function public.admin_resolve_claim(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_claim(uuid, text, text) to authenticated;
