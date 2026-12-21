begin;

create schema if not exists jd_private;
revoke all on schema jd_private from public, anon, authenticated;

create table if not exists jd_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table jd_private.admins enable row level security;

create or replace function public.jd_is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from jd_private.admins where user_id = auth.uid());
$$;

revoke all on function public.jd_is_admin() from public, anon, authenticated;
grant execute on function public.jd_is_admin() to authenticated;

create table if not exists public.jd_products (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,95}$'),
  category text not null check (category in ('dairy', 'sweets', 'drinks', 'snacks')),
  en text not null check (char_length(trim(en)) between 1 and 100),
  hi text not null check (char_length(trim(hi)) between 1 and 100),
  unit text not null check (unit in ('l', 'ml', 'kg', 'g', 'pcs', 'pack')),
  description_en text not null default '' check (char_length(description_en) <= 1200),
  description_hi text not null default '' check (char_length(description_hi) <= 1200),
  image_path text check (image_path ~ '^[a-f0-9-]{36}\.(jpg|png|webp)$'),
  revision uuid not null default gen_random_uuid(),
  position integer not null default 1000
);

create or replace function jd_private.next_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := pg_catalog.gen_random_uuid();
  return new;
end;
$$;

drop trigger if exists jd_revision on public.jd_products;
create trigger jd_revision before update on public.jd_products
for each row execute function jd_private.next_revision();

alter table public.jd_products enable row level security;
revoke all on public.jd_products from public, anon, authenticated;
grant select on public.jd_products to anon, authenticated;
grant insert, update, delete on public.jd_products to authenticated;

drop policy if exists "Shop catalog is public" on public.jd_products;
create policy "Shop catalog is public" on public.jd_products
for select to anon, authenticated using (true);

drop policy if exists "Catalog admin inserts" on public.jd_products;
create policy "Catalog admin inserts" on public.jd_products
for insert to authenticated with check ((select public.jd_is_admin()));

drop policy if exists "Catalog admin edits" on public.jd_products;
create policy "Catalog admin edits" on public.jd_products
for update to authenticated using ((select public.jd_is_admin()))
with check ((select public.jd_is_admin()));

drop policy if exists "Catalog admin removes" on public.jd_products;
create policy "Catalog admin removes" on public.jd_products
for delete to authenticated using ((select public.jd_is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jd-product-photos', 'jd-product-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Catalog admin uploads" on storage.objects;
create policy "Catalog admin uploads" on storage.objects
for insert to authenticated with check (
  bucket_id = 'jd-product-photos'
  and name ~ '^[a-f0-9-]{36}\.(jpg|png|webp)$'
  and (select public.jd_is_admin())
);

commit;
