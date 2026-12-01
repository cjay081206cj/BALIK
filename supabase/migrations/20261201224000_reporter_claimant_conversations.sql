drop policy if exists "Claimants and admins can read claims" on public.claims;
drop policy if exists "Claimants, reporters, and admins can read claims" on public.claims;

create policy "Claimants, reporters, and admins can read claims"
  on public.claims for select to authenticated
  using (
    claimant_id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1
      from public.items as item
      where item.id = claims.item_id
        and item.created_by = (select auth.uid())
    )
  );

drop policy if exists "Claimants and admins can read claim messages" on public.messages;
drop policy if exists "Claimants and admins can send claim messages" on public.messages;
drop policy if exists "Claimants and item reporters can read claim messages" on public.messages;
drop policy if exists "Claimants and item reporters can send claim messages" on public.messages;

create policy "Claimants and item reporters can read claim messages"
  on public.messages for select to authenticated
  using (
    not (select public.is_admin())
    and exists (
      select 1
      from public.claims as claim_row
      join public.items as item_row on item_row.id = claim_row.item_id
      where claim_row.id = messages.claim_id
        and (
          claim_row.claimant_id = (select auth.uid())
          or item_row.created_by = (select auth.uid())
        )
    )
  );

create policy "Claimants and item reporters can send claim messages"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and not (select public.is_admin())
    and exists (
      select 1
      from public.claims as claim_row
      join public.items as item_row on item_row.id = claim_row.item_id
      where claim_row.id = messages.claim_id
        and (
          claim_row.claimant_id = (select auth.uid())
          or item_row.created_by = (select auth.uid())
        )
    )
  );

create or replace function public.notify_item_reporter_of_claim()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  reporter_id uuid;
  item_title text;
begin
  select created_by, title
  into reporter_id, item_title
  from public.items
  where id = new.item_id;

  if reporter_id is not null then
    insert into public.notifications (recipient_id, title, message, entity_type, entity_id)
    values (
      reporter_id,
      'New claim on your found item',
      format('A claimant has requested "%s". Open My Reports to reply.', item_title),
      'claim',
      new.id
    );
  end if;

  return new;
end;
$$;

revoke all on function public.notify_item_reporter_of_claim() from public, anon, authenticated;

drop trigger if exists on_claim_notify_item_reporter on public.claims;
create trigger on_claim_notify_item_reporter
  after insert on public.claims
  for each row execute procedure public.notify_item_reporter_of_claim();
