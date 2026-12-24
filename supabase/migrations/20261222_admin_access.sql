-- Run against the existing NestDesk schema. No password, bearer token or
-- customer credential is retained. The cases migration is also required to
-- open a preview. Only the server's service role may use these objects.
begin;

create table if not exists public.admin_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('administrator','support','finance','sales','auditor')),
  changed_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.admin_preview_sessions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.admin_staff(user_id) on delete cascade,
  auth_session_id uuid not null,
  target_role text not null check (target_role in ('owner','tenant')),
  target_id uuid not null,
  target_user_id uuid not null,
  property_id uuid not null,
  case_id uuid not null,
  reason text not null check (reason in ('billing','access','display')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  ended_at timestamptz,
  ended_by uuid,
  outcome text check (outcome in ('exited','revoked','scope_changed','expired')),
  check (expires_at > started_at and expires_at <= started_at + interval '10 minutes'),
  check ((ended_at is null) = (outcome is null))
);
create index if not exists admin_preview_live on public.admin_preview_sessions (staff_id, expires_at)
  where ended_at is null;

alter table public.admin_staff enable row level security;
alter table public.admin_preview_sessions enable row level security;
revoke all on public.admin_staff, public.admin_preview_sessions from public, anon, authenticated, service_role;
grant select on public.admin_staff to service_role;
grant select, insert on public.admin_preview_sessions to service_role;
grant update (ended_at, ended_by, outcome) on public.admin_preview_sessions to service_role;

-- Bootstrap the original verified account once, by immutable user ID. An empty
-- installation needs its first verified staff account seeded by the DBA.
insert into public.admin_staff(user_id, role)
select id, 'administrator' from auth.users
where lower(email) = 'support@nestdesk.in' and email_confirmed_at is not null
  and deleted_at is null
on conflict (user_id) do nothing;

create or replace function public.admin_staff_directory()
returns table (user_id uuid, email text, role text, changed_at timestamptz)
language sql security definer set search_path = ''
as $$
  select s.user_id, u.email::text, s.role, s.changed_at
  from public.admin_staff s join auth.users u on u.id = s.user_id
  where s.revoked_at is null order by s.changed_at desc;
$$;

-- Never attach admin-only events to owner_id: customer audit policies allow
-- owners to read their own operational history.
create or replace function public.audit_admin_preview()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Recheck the grant atomically after the diagnostic query: a role may
    -- have changed between its original permission check and this insert.
    perform 1 from public.admin_staff where user_id = new.staff_id
      and role in ('administrator','support') and revoked_at is null for share;
    if not found or new.staff_id = new.target_user_id then
      raise exception 'Preview not authorized';
    end if;
  end if;
  insert into public.audit_logs(user_id, action, table_name, record_id, new_value)
  values (coalesce(new.ended_by, new.staff_id),
    'admin_preview_' || coalesce(new.outcome, 'started'), 'admin_preview_sessions', new.id,
    jsonb_build_object('staff_id', new.staff_id, 'role', new.target_role, 'target_id', new.target_id,
      'target_user_id', new.target_user_id, 'property_id', new.property_id, 'case_id', new.case_id,
      'reason', new.reason, 'expires_at', new.expires_at, 'ended_at', new.ended_at));
  return new;
end;
$$;
drop trigger if exists log_admin_preview on public.admin_preview_sessions;
create trigger log_admin_preview after insert or update of ended_at on public.admin_preview_sessions
  for each row execute function public.audit_admin_preview();

create or replace function public.set_admin_staff(p_actor uuid, p_email text, p_role text, p_target uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
  previous text;
begin
  -- Serialize changes so concurrent demotions cannot remove every admin.
  lock table public.admin_staff in share row exclusive mode;
  if not exists (select 1 from public.admin_staff where user_id = p_actor
    and role = 'administrator' and revoked_at is null) then return false; end if;
  if p_role is null then
    target := p_target;
  else
    select id into target from auth.users where lower(email) = lower(btrim(p_email))
      and (p_target is null or id = p_target)
      and email_confirmed_at is not null and deleted_at is null;
  end if;
  if target is null or target = p_actor then return false; end if;
  select role into previous from public.admin_staff where user_id = target and revoked_at is null;
  if previous is not distinct from p_role then return false; end if;

  if p_role is null then
    update public.admin_staff set revoked_at = now(), changed_at = now() where user_id = target;
  else
    insert into public.admin_staff(user_id, role) values (target, p_role)
      on conflict (user_id) do update set role = excluded.role, revoked_at = null, changed_at = now();
  end if;
  update public.admin_preview_sessions set ended_at = now(), ended_by = p_actor, outcome = 'revoked'
    where staff_id = target and ended_at is null and expires_at > now();
  insert into public.audit_logs(user_id, action, table_name, record_id, old_value, new_value)
    values (p_actor, case when p_role is null then 'admin_staff_revoked' else 'admin_staff_assigned' end,
      'admin_staff', target, jsonb_build_object('role', previous), jsonb_build_object('role', p_role));
  return true;
end;
$$;

revoke all on function public.audit_admin_preview() from public, anon, authenticated;
revoke all on function public.admin_staff_directory(), public.set_admin_staff(uuid, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.admin_staff_directory(), public.set_admin_staff(uuid, text, text, uuid)
  to service_role;
commit;
