create or replace function public.enforce_cvsu_email_domain()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.email is null or (
    new.email !~* '^[A-Z0-9._%+-]+@cvsu[.]edu[.]ph$'
    and lower(trim(new.email)) <> 'admindemo103@gmail.com'
  ) then
    raise exception 'Students must use @cvsu.edu.ph; only the designated admin email may use another domain'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
