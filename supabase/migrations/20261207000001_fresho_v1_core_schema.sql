-- Fresho v1 core schema — applied to Supabase project gfgkjpefiyahckulrqbf (fresho) on 2026-12-07.
-- This file mirrors the live migration `fresho_v1_core_schema` for reproducibility.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null, full_name text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','plus')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner','manager','staff')),
  created_at timestamptz not null default now(), unique (business_id, user_id)
);
create table if not exists public.business_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null, role text not null default 'staff' check (role in ('manager','staff')),
  token text not null unique default gen_random_uuid()::text,
  invited_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 160),
  barcode text, brand text, category text, image_url text,
  quantity numeric check (quantity is null or quantity >= 0), unit text, location text,
  expiry_date date not null, opened_date date, notes text,
  status text not null default 'active' check (status in ('active','used','binned')),
  resolved_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.barcode_products (
  barcode text primary key check (char_length(barcode) between 4 and 32),
  name text not null, brand text, category text, image_url text,
  source text not null default 'open_food_facts', raw jsonb,
  last_fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  kind text not null check (kind in ('expired','today','soon')),
  alert_date date not null default current_date,
  is_read boolean not null default false, is_dismissed boolean not null default false,
  created_at timestamptz not null default now(), unique (ingredient_id, kind, alert_date)
);
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  action text not null check (action in ('added','edited','used','binned','restored','deleted')),
  ingredient_name text, metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_businesses_owner on public.businesses(owner_id);
create index if not exists idx_memberships_user on public.memberships(user_id);
create index if not exists idx_memberships_business on public.memberships(business_id);
create index if not exists idx_invites_business on public.business_invites(business_id);
create index if not exists idx_ingredients_business_expiry on public.ingredients(business_id, expiry_date);
create index if not exists idx_ingredients_business_status on public.ingredients(business_id, status);
create index if not exists idx_ingredients_barcode on public.ingredients(barcode) where barcode is not null;
create index if not exists idx_alerts_business_created on public.alerts(business_id, created_at desc);
create index if not exists idx_activity_business_created on public.activity_log(business_id, created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_businesses_updated on public.businesses;
create trigger trg_businesses_updated before update on public.businesses for each row execute function public.set_updated_at();
drop trigger if exists trg_ingredients_updated on public.ingredients;
create trigger trg_ingredients_updated before update on public.ingredients for each row execute function public.set_updated_at();
drop trigger if exists trg_barcode_products_updated on public.barcode_products;
create trigger trg_barcode_products_updated before update on public.barcode_products for each row execute function public.set_updated_at();

create or replace function public.is_business_member(p_business_id uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.memberships m where m.business_id = p_business_id and m.user_id = auth.uid()); $$;
create or replace function public.has_business_role(p_business_id uuid, p_roles text[])
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.memberships m where m.business_id = p_business_id and m.user_id = auth.uid() and m.role = any(p_roles)); $$;
revoke all on function public.is_business_member(uuid) from public;
revoke all on function public.has_business_role(uuid, text[]) from public;
grant execute on function public.is_business_member(uuid) to authenticated;
grant execute on function public.has_business_role(uuid, text[]) to authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email,''), new.raw_user_meta_data->>'full_name')
  on conflict (id) do update set email = excluded.email;
  return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.handle_new_business() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.memberships (business_id, user_id, role) values (new.id, new.owner_id, 'owner')
  on conflict (business_id, user_id) do nothing;
  return new; end; $$;
drop trigger if exists trg_new_business_membership on public.businesses;
create trigger trg_new_business_membership after insert on public.businesses for each row execute function public.handle_new_business();

create or replace function public.enforce_free_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare v_plan text; v_count int;
begin
  if new.status <> 'active' then return new; end if;
  select plan into v_plan from public.businesses where id = new.business_id;
  if v_plan = 'free' then
    select count(*) into v_count from public.ingredients where business_id = new.business_id and status = 'active' and (tg_op = 'INSERT' or id <> new.id);
    if v_count >= 10 then raise exception 'FREE_LIMIT_REACHED: Free plan is limited to 10 active ingredients'; end if;
  end if; return new; end; $$;
drop trigger if exists trg_enforce_free_limit on public.ingredients;
create trigger trg_enforce_free_limit before insert or update of status, business_id on public.ingredients for each row execute function public.enforce_free_limit();

create or replace function public.sync_ingredient_alert() returns trigger language plpgsql security definer set search_path = public as $$
declare v_days int; v_kind text;
begin
  delete from public.alerts where ingredient_id = new.id and is_read = false;
  if new.status = 'active' then
    v_days := new.expiry_date - current_date;
    v_kind := case when v_days < 0 then 'expired' when v_days = 0 then 'today' when v_days <= 3 then 'soon' else null end;
    if v_kind is not null then
      insert into public.alerts (business_id, ingredient_id, kind, alert_date) values (new.business_id, new.id, v_kind, current_date)
      on conflict (ingredient_id, kind, alert_date) do nothing;
    end if; end if; return new; end; $$;
drop trigger if exists trg_sync_ingredient_alert on public.ingredients;
create trigger trg_sync_ingredient_alert after insert or update of expiry_date, status on public.ingredients for each row execute function public.sync_ingredient_alert();

create or replace function public.refresh_business_alerts(p_business_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare r record; v_days int; v_kind text;
begin
  if not public.is_business_member(p_business_id) then raise exception 'Not a member of this business'; end if;
  delete from public.alerts where business_id = p_business_id and is_read = false;
  for r in select * from public.ingredients where business_id = p_business_id and status = 'active' and expiry_date <= current_date + 3 loop
    v_days := r.expiry_date - current_date;
    v_kind := case when v_days < 0 then 'expired' when v_days = 0 then 'today' else 'soon' end;
    insert into public.alerts (business_id, ingredient_id, kind, alert_date) values (p_business_id, r.id, v_kind, current_date)
    on conflict (ingredient_id, kind, alert_date) do nothing;
  end loop; end; $$;
revoke all on function public.refresh_business_alerts(uuid) from public;
grant execute on function public.refresh_business_alerts(uuid) to authenticated;

create or replace view public.ingredients_with_status with (security_invoker = true) as
select i.*, (i.expiry_date - current_date) as days_left,
  case when i.status <> 'active' then i.status when i.expiry_date < current_date then 'expired'
       when i.expiry_date = current_date then 'today' when i.expiry_date <= current_date + 3 then 'soon' else 'ok' end as expiry_status
from public.ingredients i;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.memberships enable row level security;
alter table public.business_invites enable row level security;
alter table public.ingredients enable row level security;
alter table public.barcode_products enable row level security;
alter table public.alerts enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or exists (select 1 from public.memberships m1 join public.memberships m2 on m1.business_id = m2.business_id where m1.user_id = auth.uid() and m2.user_id = profiles.id));
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists businesses_select on public.businesses;
create policy businesses_select on public.businesses for select to authenticated using (owner_id = auth.uid() or public.is_business_member(id));
drop policy if exists businesses_insert on public.businesses;
create policy businesses_insert on public.businesses for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists businesses_update on public.businesses;
create policy businesses_update on public.businesses for update to authenticated using (public.has_business_role(id, array['owner','manager'])) with check (public.has_business_role(id, array['owner','manager']));
drop policy if exists businesses_delete on public.businesses;
create policy businesses_delete on public.businesses for delete to authenticated using (owner_id = auth.uid());
drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships for select to authenticated using (public.is_business_member(business_id));
drop policy if exists memberships_insert on public.memberships;
create policy memberships_insert on public.memberships for insert to authenticated with check (public.has_business_role(business_id, array['owner','manager']));
drop policy if exists memberships_update on public.memberships;
create policy memberships_update on public.memberships for update to authenticated using (public.has_business_role(business_id, array['owner'])) with check (public.has_business_role(business_id, array['owner']));
drop policy if exists memberships_delete on public.memberships;
create policy memberships_delete on public.memberships for delete to authenticated using (public.has_business_role(business_id, array['owner']) and role <> 'owner');
drop policy if exists invites_select on public.business_invites;
create policy invites_select on public.business_invites for select to authenticated using (public.is_business_member(business_id));
drop policy if exists invites_insert on public.business_invites;
create policy invites_insert on public.business_invites for insert to authenticated with check (public.has_business_role(business_id, array['owner','manager']));
drop policy if exists invites_update on public.business_invites;
create policy invites_update on public.business_invites for update to authenticated using (public.has_business_role(business_id, array['owner','manager'])) with check (public.has_business_role(business_id, array['owner','manager']));
drop policy if exists invites_delete on public.business_invites;
create policy invites_delete on public.business_invites for delete to authenticated using (public.has_business_role(business_id, array['owner','manager']));
drop policy if exists ingredients_select on public.ingredients;
create policy ingredients_select on public.ingredients for select to authenticated using (public.is_business_member(business_id));
drop policy if exists ingredients_insert on public.ingredients;
create policy ingredients_insert on public.ingredients for insert to authenticated with check (public.is_business_member(business_id));
drop policy if exists ingredients_update on public.ingredients;
create policy ingredients_update on public.ingredients for update to authenticated using (public.is_business_member(business_id)) with check (public.is_business_member(business_id));
drop policy if exists ingredients_delete on public.ingredients;
create policy ingredients_delete on public.ingredients for delete to authenticated using (public.has_business_role(business_id, array['owner','manager']) or created_by = auth.uid());
drop policy if exists barcode_products_select on public.barcode_products;
create policy barcode_products_select on public.barcode_products for select to authenticated using (auth.uid() is not null);
drop policy if exists barcode_products_insert on public.barcode_products;
create policy barcode_products_insert on public.barcode_products for insert to authenticated with check (auth.uid() is not null);
drop policy if exists barcode_products_update on public.barcode_products;
create policy barcode_products_update on public.barcode_products for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
drop policy if exists alerts_select on public.alerts;
create policy alerts_select on public.alerts for select to authenticated using (public.is_business_member(business_id));
drop policy if exists alerts_insert on public.alerts;
create policy alerts_insert on public.alerts for insert to authenticated with check (public.is_business_member(business_id));
drop policy if exists alerts_update on public.alerts;
create policy alerts_update on public.alerts for update to authenticated using (public.is_business_member(business_id)) with check (public.is_business_member(business_id));
drop policy if exists alerts_delete on public.alerts;
create policy alerts_delete on public.alerts for delete to authenticated using (public.is_business_member(business_id));
drop policy if exists activity_select on public.activity_log;
create policy activity_select on public.activity_log for select to authenticated using (public.is_business_member(business_id));
drop policy if exists activity_insert on public.activity_log;
create policy activity_insert on public.activity_log for insert to authenticated with check (public.is_business_member(business_id));

grant select, insert, update, delete on public.profiles, public.businesses, public.memberships, public.business_invites, public.ingredients, public.barcode_products, public.alerts, public.activity_log to authenticated;
grant select on public.ingredients_with_status to authenticated;
