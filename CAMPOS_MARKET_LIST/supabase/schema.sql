create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  quantity numeric(10, 3) not null default 1,
  unit text not null default 'un',
  price numeric(10, 2) check (price is null or price >= 0),
  picked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint shopping_items_quantity_valid
    check (quantity > 0 and quantity <= 999 and (unit = 'kg' or quantity = trunc(quantity))),
  constraint shopping_items_unit_valid
    check (unit in ('un', 'kg'))
);

alter table public.shopping_items enable row level security;

alter table public.shopping_items
  add column if not exists unit text not null default 'un';
alter table public.shopping_items
  alter column quantity type numeric(10, 3) using quantity::numeric;
alter table public.shopping_items
  alter column quantity set default 1;
alter table public.shopping_items
  drop constraint if exists shopping_items_quantity_check;
alter table public.shopping_items
  drop constraint if exists shopping_items_quantity_valid;
alter table public.shopping_items
  add constraint shopping_items_quantity_valid
  check (quantity > 0 and quantity <= 999 and (unit = 'kg' or quantity = trunc(quantity)));
alter table public.shopping_items
  drop constraint if exists shopping_items_unit_check;
alter table public.shopping_items
  drop constraint if exists shopping_items_unit_valid;
alter table public.shopping_items
  add constraint shopping_items_unit_valid
  check (unit in ('un', 'kg'));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.shopping_items to authenticated;

drop policy if exists "Users can view their own shopping items" on public.shopping_items;
drop policy if exists "Users can add their own shopping items" on public.shopping_items;
drop policy if exists "Users can update their own shopping items" on public.shopping_items;
drop policy if exists "Users can delete their own shopping items" on public.shopping_items;

create policy "Users can view their own shopping items"
  on public.shopping_items for select
  using (auth.uid() = owner_id);

create policy "Users can add their own shopping items"
  on public.shopping_items for insert
  with check (auth.uid() = owner_id);

create policy "Users can update their own shopping items"
  on public.shopping_items for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Users can delete their own shopping items"
  on public.shopping_items for delete
  using (auth.uid() = owner_id);
