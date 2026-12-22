begin;

create table if not exists public.jd_orders (
  id bigint generated always as identity primary key,
  request_id uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fulfilment text not null check (fulfilment in ('pickup', 'delivery')),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  area text not null default '',
  preferred_time time,
  items jsonb not null,
  status text not null default 'received'
    check (status in ('received', 'confirmed', 'ready', 'out_for_delivery', 'completed', 'cancelled'))
);

create index if not exists jd_orders_phone_recent on public.jd_orders (phone, created_at desc);
create index if not exists jd_orders_recent on public.jd_orders (created_at desc);
alter table public.jd_orders enable row level security;
revoke all on public.jd_orders from public, anon, authenticated;
grant select on public.jd_orders to authenticated;
drop policy if exists "Catalog admins read orders" on public.jd_orders;
create policy "Catalog admins read orders" on public.jd_orders for select to authenticated
using ((select public.jd_is_admin()));

create or replace function public.jd_submit_order(
  p_request uuid, p_method text, p_phone text, p_area text, p_time text, p_items jsonb
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  order_id bigint;
  line jsonb;
  product public.jd_products%rowtype;
  snapshots jsonb := '[]'::jsonb;
  seen_ids text[] := array[]::text[];
  order_time time;
  quantity text;
  unit text;
begin
  if p_request is null or p_method is null or p_method not in ('pickup', 'delivery')
    or p_phone is null or p_phone !~ '^[6-9][0-9]{9}$'
    or char_length(coalesce(p_area, '')) > 120
    or (p_method = 'delivery' and char_length(trim(coalesce(p_area, ''))) = 0)
    or p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Invalid order details' using errcode = '22023';
  end if;

  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Invalid order length' using errcode = '22023';
  end if;

  if coalesce(p_time, '') <> '' then
    if p_time !~ '^[0-2][0-9]:[0-5][0-9]$' then
      raise exception 'Invalid preferred time' using errcode = '22023';
    end if;
    order_time := p_time::time;
    if order_time < time '05:00' or order_time > time '21:00' then
      raise exception 'Preferred time is outside shop hours' using errcode = '22023';
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(684150125);
  select id into order_id from public.jd_orders where request_id = p_request and phone = p_phone;
  if found then return 'JD-' || order_id::text; end if;
  if (select count(*) from public.jd_orders where phone = p_phone and created_at > now() - interval '10 minutes') >= 4
    or (select count(*) from public.jd_orders where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Too many order requests' using errcode = 'P0001';
  end if;

  for line in select value from jsonb_array_elements(p_items) loop
    quantity := line->>'quantity';
    unit := line->>'unit';
    if quantity is null or quantity !~ '^[0-9]{0,4}(\.[0-9]{1,3})?$'
      or quantity = '' or unit is null or unit not in ('l', 'ml', 'kg', 'g', 'pcs', 'pack') then
      raise exception 'Invalid item quantity or unit' using errcode = '22023';
    end if;
    if quantity::numeric <= 0 or quantity::numeric > 9999 then
      raise exception 'Invalid item quantity' using errcode = '22023';
    end if;
    select * into product from public.jd_products where id = line->>'id';
    if not found or product.id = any(seen_ids) then
      raise exception 'An item is missing from the catalog or repeated' using errcode = '22023';
    end if;
    seen_ids := array_append(seen_ids, product.id);
    snapshots := snapshots || jsonb_build_array(jsonb_build_object(
      'id', product.id, 'en', product.en, 'hi', product.hi, 'quantity', quantity, 'unit', unit
    ));
  end loop;

  insert into public.jd_orders (request_id, fulfilment, phone, area, preferred_time, items)
  values (p_request, p_method, p_phone, case when p_method = 'delivery' then trim(p_area) else '' end,
    order_time, snapshots)
  returning id into order_id;
  return 'JD-' || order_id::text;
end;
$$;

create or replace function public.jd_advance_order(p_id bigint, p_expected text, p_next text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.jd_is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  update public.jd_orders
    set status = p_next, updated_at = now()
    where id = p_id and status = p_expected and (
      (p_next = 'cancelled' and status not in ('completed', 'cancelled'))
      or (status = 'received' and p_next = 'confirmed')
      or (status = 'confirmed' and fulfilment = 'pickup' and p_next = 'ready')
      or (status = 'confirmed' and fulfilment = 'delivery' and p_next = 'out_for_delivery')
      or (status in ('ready', 'out_for_delivery') and p_next = 'completed')
    );
  return found;
end;
$$;

revoke all on function public.jd_submit_order(uuid, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.jd_submit_order(uuid, text, text, text, text, jsonb) to anon, authenticated;
revoke all on function public.jd_advance_order(bigint, text, text) from public, anon, authenticated;
grant execute on function public.jd_advance_order(bigint, text, text) to authenticated;

commit;
