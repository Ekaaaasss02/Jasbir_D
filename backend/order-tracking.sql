begin;

create table if not exists jd_private.order_lookup_attempts (
  window_start timestamptz not null,
  order_key bigint not null,
  attempts smallint not null,
  primary key (window_start, order_key)
);
alter table jd_private.order_lookup_attempts enable row level security;
revoke all on jd_private.order_lookup_attempts from public, anon, authenticated;

create or replace function public.jd_track_order(p_reference text, p_phone text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  lookup_id bigint;
  window_at timestamptz := pg_catalog.date_bin(interval '15 minutes', now(), timestamptz '2000-01-01 UTC');
  result jsonb;
begin
  if p_reference is null or p_reference !~ '^JD-[1-9][0-9]{0,17}$'
    or p_phone is null or p_phone !~ '^[6-9][0-9]{9}$' then
    return null;
  end if;
  lookup_id := substring(p_reference from 4)::bigint;

  delete from jd_private.order_lookup_attempts where window_start < window_at - interval '15 minutes';

  -- Count every attempt independently of whether the order and phone match.
  insert into jd_private.order_lookup_attempts as limits (window_start, order_key, attempts)
  values (window_at, 0, 1)
  on conflict (window_start, order_key) do update set attempts = limits.attempts + 1
  where limits.attempts < 300;
  if not found then return null; end if;

  insert into jd_private.order_lookup_attempts as limits (window_start, order_key, attempts)
  values (window_at, lookup_id, 1)
  on conflict (window_start, order_key) do update set attempts = limits.attempts + 1
  where limits.attempts < 12;
  if not found then return null; end if;

  select jsonb_build_object('status', status, 'updated_at', updated_at)
    into result from public.jd_orders where id = lookup_id and phone = p_phone;
  return result;
end;
$$;

revoke all on function public.jd_track_order(text, text) from public, anon, authenticated;
grant execute on function public.jd_track_order(text, text) to anon, authenticated;

commit;
