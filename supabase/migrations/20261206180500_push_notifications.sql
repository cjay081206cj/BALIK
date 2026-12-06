create table public.push_tokens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, expo_push_token)
);

create index push_tokens_user_id_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

grant select, insert, update, delete on public.push_tokens to authenticated;

create policy "Users manage their own push tokens"
  on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.push_notification_dispatches (
  event text not null check (event in ('new_claim_request', 'new_chat_message')),
  record_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (event, record_id)
);

alter table public.push_notification_dispatches enable row level security;
revoke all on table public.push_notification_dispatches from public, anon, authenticated;
grant select, insert, delete on public.push_notification_dispatches to service_role;

create or replace function public.notify_claim_participant_of_message()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  claimant_id uuid;
  reporter_id uuid;
  recipient_id uuid;
  item_title text;
begin
  select claim_row.claimant_id, item_row.created_by, item_row.title
  into claimant_id, reporter_id, item_title
  from public.claims as claim_row
  join public.items as item_row on item_row.id = claim_row.item_id
  where claim_row.id = new.claim_id;

  if not found then
    return new;
  end if;

  if new.sender_id = claimant_id then
    recipient_id := reporter_id;
  elsif new.sender_id = reporter_id then
    recipient_id := claimant_id;
  else
    return new;
  end if;

  if recipient_id is null or recipient_id = new.sender_id then
    return new;
  end if;

  insert into public.notifications (recipient_id, title, message, entity_type, entity_id)
  values (
    recipient_id,
    'New chat message',
    format('You have a new message about "%s". Open My Reports to reply.', item_title),
    'claim',
    new.claim_id
  );

  return new;
end;
$$;

revoke all on function public.notify_claim_participant_of_message() from public, anon, authenticated;

drop trigger if exists on_message_notify_claim_participant on public.messages;
create trigger on_message_notify_claim_participant
  after insert on public.messages
  for each row execute procedure public.notify_claim_participant_of_message();
