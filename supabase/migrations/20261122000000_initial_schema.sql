create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  title text not null,
  type text not null check (type in ('Lost', 'Found')),
  category text not null,
  description text not null,
  location text not null,
  item_date date not null default current_date,
  reporter text not null,
  image_url text not null default '',
  status text not null default 'Open'
    check (status in ('Open', 'Pending Claim', 'Returned')),
  created_at timestamptz not null default now()
);

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  claimant_id uuid not null references public.profiles (id) on delete cascade,
  claimant_name text not null,
  message text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index items_created_by_idx on public.items (created_by);
create index claims_item_id_idx on public.claims (item_id);
create index claims_claimant_id_idx on public.claims (claimant_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'user');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.sync_item_status_from_claim()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'pending' then
    update public.items set status = 'Pending Claim' where id = new.item_id;
  elsif new.status = 'approved' then
    update public.items set status = 'Returned' where id = new.item_id;
  elsif new.status = 'rejected' then
    update public.items
    set status = case
      when exists (
        select 1 from public.claims
        where item_id = new.item_id and id <> new.id and status = 'pending'
      ) then 'Pending Claim'
      else 'Open'
    end
    where id = new.item_id and status <> 'Returned';
  end if;
  return new;
end;
$$;

create trigger on_claim_status_changed
  after insert or update of status on public.claims
  for each row execute procedure public.sync_item_status_from_claim();

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.claims enable row level security;

grant select on public.profiles to authenticated;
grant select on public.items to anon, authenticated;
grant insert, update, delete on public.items to authenticated;
grant select, insert, update on public.claims to authenticated;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create policy "Users can read their profile and admins can read all profiles"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Anyone can browse item reports"
  on public.items for select to anon, authenticated
  using (true);

create policy "Signed-in users can create reports for themselves"
  on public.items for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'Open');

create policy "Admins can update item reports"
  on public.items for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Admins can delete item reports"
  on public.items for delete to authenticated
  using ((select public.is_admin()));

create policy "Claimants and admins can read claims"
  on public.claims for select to authenticated
  using (claimant_id = (select auth.uid()) or (select public.is_admin()));

create policy "Signed-in users can claim open found items"
  on public.claims for insert to authenticated
  with check (
    claimant_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.items
      where id = item_id
        and type = 'Found'
        and status = 'Open'
        and created_by is distinct from (select auth.uid())
    )
  );

create policy "Admins can resolve claims"
  on public.claims for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
