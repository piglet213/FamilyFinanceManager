create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80)
);

create table public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (family_id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  unique (family_id, id)
);
create unique index categories_family_name on public.categories (family_id, lower(name));

create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  category_id uuid not null,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  foreign key (family_id, category_id) references public.categories(family_id, id) on delete restrict
);
create unique index subcategories_category_name on public.subcategories (family_id, category_id, lower(name));

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.categories enable row level security;
alter table public.subcategories enable row level security;

revoke all on public.families, public.family_members, public.categories, public.subcategories from public, anon, authenticated;
grant select on public.families, public.family_members to authenticated;
grant select on public.categories, public.subcategories to authenticated;
grant insert (family_id, name), update (name) on public.categories to authenticated;
grant insert (family_id, category_id, name), update (name) on public.subcategories to authenticated;

create policy "read own memberships" on public.family_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy "read own families" on public.families for select to authenticated
  using (id in (select family_id from public.family_members where user_id = (select auth.uid())));

create policy "read family categories" on public.categories for select to authenticated
  using (family_id in (select family_id from public.family_members where user_id = (select auth.uid())));
create policy "add family categories" on public.categories for insert to authenticated
  with check (family_id in (select family_id from public.family_members where user_id = (select auth.uid())));
create policy "edit family categories" on public.categories for update to authenticated
  using (family_id in (select family_id from public.family_members where user_id = (select auth.uid())))
  with check (family_id in (select family_id from public.family_members where user_id = (select auth.uid())));

create policy "read family subcategories" on public.subcategories for select to authenticated
  using (family_id in (select family_id from public.family_members where user_id = (select auth.uid())));
create policy "add family subcategories" on public.subcategories for insert to authenticated
  with check (family_id in (select family_id from public.family_members where user_id = (select auth.uid())));
create policy "edit family subcategories" on public.subcategories for update to authenticated
  using (family_id in (select family_id from public.family_members where user_id = (select auth.uid())))
  with check (family_id in (select family_id from public.family_members where user_id = (select auth.uid())));
