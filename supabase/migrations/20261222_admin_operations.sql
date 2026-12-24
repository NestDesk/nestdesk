-- Apply after 20261222_admin_access.sql. All operations remain service-only.
begin;

create table if not exists public.admin_cases (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 4 and 160),
  team text not null check (team in ('support','finance','operations')),
  priority text not null check (priority in ('urgent','normal','low')),
  status text not null default 'open' check (status in ('open','in_progress','waiting','resolved')),
  owner_id uuid references public.owners(id) on delete set null,
  tenant_id uuid references public.tenants(id) on delete set null,
  order_id uuid references public.payment_orders(id) on delete set null,
  created_by uuid not null,
  assigned_to uuid,
  updated_by uuid not null,
  note text check (length(note) <= 1000),
  due_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (owner_id is null or tenant_id is null),
  check (order_id is null or team = 'finance'),
  check (team <> 'finance' or tenant_id is null)
);
create index if not exists admin_cases_queue on public.admin_cases (team, status, due_at);
create index if not exists admin_cases_owner on public.admin_cases (owner_id);
create index if not exists admin_cases_tenant on public.admin_cases (tenant_id);

-- Serialize preview creation with reassignment and resolution. An already
-- revoked case must not issue a snapshot between the server check and insert.
create or replace function public.validate_admin_case_scope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.admin_cases c join public.admin_staff s on s.user_id = new.staff_id
    where c.id=new.case_id and c.status <> 'resolved' and s.revoked_at is null
      and (s.role='administrator' or (s.role='support' and c.team <> 'finance' and c.assigned_to=s.user_id))
      and ((new.target_role='owner' and c.owner_id=new.target_id)
        or (new.target_role='tenant' and c.tenant_id=new.target_id))
    for share of c;
  if not found then raise exception 'Case no longer eligible'; end if;
  return new;
end;
$$;
revoke all on function public.validate_admin_case_scope() from public, anon, authenticated;
drop trigger if exists validate_admin_case_scope on public.admin_preview_sessions;
create trigger validate_admin_case_scope before insert on public.admin_preview_sessions
  for each row execute function public.validate_admin_case_scope();

create table if not exists public.admin_case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.admin_cases(id),
  actor_id uuid not null,
  status text not null,
  assigned_to uuid,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists admin_case_history on public.admin_case_events (case_id, created_at desc);
alter table public.admin_cases enable row level security;
alter table public.admin_case_events enable row level security;
revoke all on public.admin_cases, public.admin_case_events from public, anon, authenticated, service_role;
grant select,insert on public.admin_cases to service_role;
grant update(status, assigned_to, updated_by, note, due_at, updated_at) on public.admin_cases to service_role;
grant select on public.admin_case_events to service_role;

create or replace function public.log_admin_case()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and (new.status='resolved' or new.assigned_to is distinct from old.assigned_to) then
    update public.admin_preview_sessions set ended_at=now(), ended_by=new.updated_by, outcome='scope_changed'
      where case_id=new.id and ended_at is null and expires_at>now();
  end if;
  insert into public.admin_case_events(case_id,actor_id,status,assigned_to,note)
    values(new.id,new.updated_by,new.status,new.assigned_to,new.note);
  insert into public.audit_logs(user_id,action,table_name,record_id,new_value)
    values(new.updated_by,case when tg_op='INSERT' then 'admin_case_created' else 'admin_case_updated' end,
      'admin_cases',new.id,jsonb_build_object('status',new.status,'team',new.team,'assigned_to',new.assigned_to));
  return new;
end;
$$;
drop trigger if exists log_admin_case on public.admin_cases;
create trigger log_admin_case after insert or update of status, assigned_to, note, due_at on public.admin_cases
  for each row execute function public.log_admin_case();

alter table public.credit_transactions drop constraint if exists credit_transactions_event_type_check;
alter table public.credit_transactions add constraint credit_transactions_event_type_check
  check (event_type in ('admin_credit_added','admin_credit_reversed','credit_used','downgrade_credit_added'));
alter table public.credit_transactions add column if not exists reversal_of uuid references public.credit_transactions(id);
create unique index if not exists credit_reversal_once on public.credit_transactions(reversal_of) where reversal_of is not null;

-- A request ID is the ledger entry ID. Replaying an identical request is safe.
create or replace function public.adjust_admin_credit(
  p_actor uuid, p_request uuid, p_owner uuid, p_amount integer, p_reverse uuid, p_reason text
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  balance integer;
  original public.credit_transactions%rowtype;
  kind text := case when p_reverse is null then 'admin_credit_added' else 'admin_credit_reversed' end;
  updated integer;
begin
  if not exists (select 1 from public.admin_staff where user_id=p_actor and revoked_at is null and role in ('finance','administrator'))
    or length(btrim(coalesce(p_reason,''))) not between 4 and 500 then raise exception 'invalid adjustment'; end if;
  select coalesce(unused_credit_paise,0) into strict balance from public.owners where id=p_owner for update;
  select * into original from public.credit_transactions where id=p_request;
  if found then
    if original.owner_id <> p_owner or original.created_by is distinct from p_actor::text
       or original.reversal_of is distinct from p_reverse or original.event_type <> kind
       or original.note is distinct from p_reason or (p_reverse is null and original.amount_paise is distinct from p_amount)
      then raise exception 'conflicting request'; end if;
    return balance;
  end if;
  if p_reverse is not null then
    select * into strict original from public.credit_transactions
      where id=p_reverse and owner_id=p_owner and event_type='admin_credit_added';
    if exists (select 1 from public.credit_transactions where reversal_of=p_reverse) then raise exception 'already reversed'; end if;
    p_amount := original.amount_paise;
  end if;
  if p_amount is null or p_amount not between 100 and 10000000 then raise exception 'invalid amount'; end if;
  updated := balance + case when p_reverse is null then p_amount else -p_amount end;
  if updated < 0 then raise exception 'insufficient balance'; end if;
  update public.owners set unused_credit_paise=updated where id=p_owner;
  insert into public.credit_transactions(id,owner_id,event_type,amount_paise,balance_before,balance_after,note,created_by,reversal_of)
    values(p_request,p_owner,kind,p_amount,balance,updated,p_reason,p_actor::text,p_reverse);
  insert into public.audit_logs(user_id,action,table_name,record_id,old_value,new_value)
    values(p_actor,kind,'credit_transactions',p_request,jsonb_build_object('balance',balance),
      jsonb_build_object('balance',updated,'owner_id',p_owner,'reversal_of',p_reverse));
  return updated;
end;
$$;

create or replace function public.offer_admin_plan(p_actor uuid, p_owner uuid, p_plan uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare previous uuid;
begin
  if not exists (select 1 from public.admin_staff where user_id=p_actor and revoked_at is null and role in ('finance','administrator'))
    then raise exception 'not allowed'; end if;
  perform 1 from public.owners where id=p_owner for update;
  if not found then raise exception 'owner unavailable'; end if;
  perform 1 from public.custom_institution_plans where id=p_plan and is_active for share;
  if not found then raise exception 'plan unavailable'; end if;
  if exists (select 1 from public.subscriptions where owner_id=p_owner and custom_plan_id=p_plan
    and status in ('active','grace_period') and (ends_at is null or ends_at > now()))
    then raise exception 'current term'; end if;
  select custom_plan_id into previous from public.owner_custom_institution_plans where owner_id=p_owner and is_active;
  if previous = p_plan then return; end if;
  update public.owner_custom_institution_plans set is_active=false, updated_at=now() where owner_id=p_owner and is_active;
  insert into public.owner_custom_institution_plans(owner_id,custom_plan_id) values(p_owner,p_plan);
  insert into public.audit_logs(user_id,action,table_name,record_id,old_value,new_value)
    values(p_actor,'admin_custom_plan_assigned','owner_custom_institution_plans',p_owner,
      jsonb_build_object('custom_plan_id',previous), jsonb_build_object('custom_plan_id',p_plan));
end;
$$;

-- Do not let a delete cascade silently remove an offer or historical order link.
create or replace function public.protect_referenced_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.owner_custom_institution_plans where custom_plan_id=old.id)
    or exists (select 1 from public.payment_orders where custom_plan_id=old.id)
    or exists (select 1 from public.subscriptions where custom_plan_id=old.id)
    then raise exception 'referenced plan'; end if;
  return old;
end;
$$;
drop trigger if exists protect_referenced_plan on public.custom_institution_plans;
create trigger protect_referenced_plan before delete on public.custom_institution_plans
  for each row execute function public.protect_referenced_plan();

revoke all on function public.log_admin_case(), public.protect_referenced_plan(),
  public.adjust_admin_credit(uuid,uuid,uuid,integer,uuid,text), public.offer_admin_plan(uuid,uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.adjust_admin_credit(uuid,uuid,uuid,integer,uuid,text),
  public.offer_admin_plan(uuid,uuid,uuid) to service_role;
alter table public.sales_leads add column if not exists id uuid not null default gen_random_uuid();
create unique index if not exists admin_lead_identity on public.sales_leads(id);
alter table public.sales_leads add column if not exists assigned_to uuid;
alter table public.sales_leads add column if not exists updated_by uuid;
alter table public.sales_leads add column if not exists follow_up_on date;

create or replace function public.audit_lead_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(user_id,action,table_name,record_id,old_value,new_value)
    values(new.updated_by,'admin_lead_updated','sales_leads',new.id,
      jsonb_build_object('status',old.status,'assigned_to',old.assigned_to,'follow_up_on',old.follow_up_on),
      jsonb_build_object('status',new.status,'assigned_to',new.assigned_to,'follow_up_on',new.follow_up_on));
  return new;
end;
$$;
revoke all on function public.audit_lead_update() from public, anon, authenticated;
drop trigger if exists audit_lead_update on public.sales_leads;
create trigger audit_lead_update after update of status,assigned_to,follow_up_on on public.sales_leads
  for each row execute function public.audit_lead_update();

-- Keep account balances and one-time promotions separate. The welcome
-- migration can be installed independently. Never return a phone key.
create or replace function public.admin_credit_summary()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare regular jsonb; promo jsonb;
begin
  select jsonb_build_object('balance',coalesce(sum(unused_credit_paise),0),
    'accounts', count(*) filter (where unused_credit_paise>0)) into regular from public.owners;
  if to_regclass('public.owner_welcome_credits') is not null then
    select jsonb_build_object('issued',count(*),'redeemed',count(*) filter (where used_at is not null),
      'used',coalesce(sum(used_paise),0),
      'expiring',count(*) filter (where owner_id is not null and used_at is null and used_paise=0
        and granted_at<=now() and expires_at>now() and expires_at<=now()+interval '7 days'))
      into promo from public.owner_welcome_credits;
  end if;
  return regular || jsonb_build_object('promo',promo);
end;
$$;
revoke all on function public.admin_credit_summary() from public, anon, authenticated;
grant execute on function public.admin_credit_summary() to service_role;
commit;
