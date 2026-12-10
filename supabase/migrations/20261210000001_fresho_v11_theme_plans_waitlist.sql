-- Mirrors live migration `fresho_v11_theme_plans_waitlist` (2026-12-10).
update public.businesses set plan = 'premium' where plan = 'plus';
alter table public.businesses drop constraint if exists businesses_plan_check;
alter table public.businesses add constraint businesses_plan_check check (plan in ('free','premium','multi_site'));

alter table public.profiles add column if not exists theme_preference text not null default 'dark' check (theme_preference in ('dark','light'));

create table if not exists public.multi_site_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  user_id uuid references public.profiles(id) on delete set null,
  business_id uuid references public.businesses(id) on delete set null,
  source text not null default 'app',
  created_at timestamptz not null default now()
);
create index if not exists idx_waitlist_created on public.multi_site_waitlist(created_at, id);
alter table public.multi_site_waitlist enable row level security;
drop policy if exists waitlist_select_own on public.multi_site_waitlist;
create policy waitlist_select_own on public.multi_site_waitlist for select to authenticated using (user_id = auth.uid());
grant select on public.multi_site_waitlist to authenticated;

create or replace function public.join_multi_site_waitlist(p_email text, p_business_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(coalesce(p_email,'')));
  v_row public.multi_site_waitlist%rowtype;
  v_position int;
  v_business uuid := null;
begin
  if auth.uid() is null then raise exception 'You must be signed in to join the waitlist'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address'; end if;
  if p_business_id is not null and public.is_business_member(p_business_id) then v_business := p_business_id; end if;
  insert into public.multi_site_waitlist (email, user_id, business_id, source)
  values (v_email, auth.uid(), v_business, 'app')
  on conflict (email) do nothing
  returning * into v_row;
  if v_row.id is null then select * into v_row from public.multi_site_waitlist where email = v_email; end if;
  select count(*) into v_position from public.multi_site_waitlist w
  where (w.created_at, w.id) <= (v_row.created_at, v_row.id);
  return jsonb_build_object(
    'email', v_row.email,
    'position', v_position,
    'offer_months', case when v_position <= 20 then 3 when v_position <= 50 then 1 else 0 end,
    'already_joined', v_row.user_id is distinct from auth.uid() and v_row.created_at < now() - interval '1 second'
  );
end; $$;
revoke all on function public.join_multi_site_waitlist(text, uuid) from public;
grant execute on function public.join_multi_site_waitlist(text, uuid) to authenticated;
