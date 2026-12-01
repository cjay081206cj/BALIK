create or replace function public.enforce_cvsu_email_domain()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.email is null or new.email !~* '^[A-Z0-9._%+-]+@cvsu[.]edu[.]ph$' then
    raise exception 'Only @cvsu.edu.ph email addresses are allowed'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger enforce_cvsu_email_domain
  before insert or update on auth.users
  for each row execute procedure public.enforce_cvsu_email_domain();
