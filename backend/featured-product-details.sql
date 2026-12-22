begin;

alter table public.jd_products
  add column if not exists featured boolean not null default false,
  add column if not exists ingredients_en text not null default '' check (char_length(ingredients_en) <= 500),
  add column if not exists ingredients_hi text not null default '' check (char_length(ingredients_hi) <= 500),
  add column if not exists allergens_en text not null default '' check (char_length(allergens_en) <= 500),
  add column if not exists allergens_hi text not null default '' check (char_length(allergens_hi) <= 500),
  add column if not exists storage_en text not null default '' check (char_length(storage_en) <= 500),
  add column if not exists storage_hi text not null default '' check (char_length(storage_hi) <= 500);

commit;
