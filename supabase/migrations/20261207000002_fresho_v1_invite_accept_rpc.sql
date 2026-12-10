-- Mirrors live migration `fresho_v1_invite_accept_rpc`.
create or replace function public.accept_business_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_invite public.business_invites%rowtype; v_user_email text;
begin
  if auth.uid() is null then raise exception 'You must be signed in to accept an invite'; end if;
  select * into v_invite from public.business_invites where token = p_token;
  if not found then raise exception 'Invite not found'; end if;
  if v_invite.accepted_at is not null then raise exception 'This invite has already been used'; end if;
  if v_invite.expires_at < now() then raise exception 'This invite has expired'; end if;
  select email into v_user_email from public.profiles where id = auth.uid();
  if lower(coalesce(v_user_email,'')) <> lower(v_invite.email) then raise exception 'This invite was sent to a different email address'; end if;
  insert into public.memberships (business_id, user_id, role) values (v_invite.business_id, auth.uid(), v_invite.role)
  on conflict (business_id, user_id) do update set role = excluded.role;
  update public.business_invites set accepted_at = now() where id = v_invite.id;
  return v_invite.business_id;
end; $$;
revoke all on function public.accept_business_invite(text) from public;
grant execute on function public.accept_business_invite(text) to authenticated;
