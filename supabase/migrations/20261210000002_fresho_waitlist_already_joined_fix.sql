-- Mirrors live migration `fresho_waitlist_already_joined_fix`.
-- already_joined is computed from a pre-insert existence check.
create or replace function public.join_multi_site_waitlist(p_email text, p_business_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(coalesce(p_email,'')));
  v_row public.multi_site_waitlist%rowtype;
  v_position int;
  v_business uuid := null;
  v_existing boolean := false;
begin
  if auth.uid() is null then raise exception 'You must be signed in to join the waitlist'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address'; end if;
  if p_business_id is not null and public.is_business_member(p_business_id) then v_business := p_business_id; end if;
  select exists(select 1 from public.multi_site_waitlist where email = v_email) into v_existing;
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
    'already_joined', v_existing
  );
end; $$;
