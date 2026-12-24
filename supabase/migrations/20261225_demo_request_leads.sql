-- Keep demo enquiries alongside institution sales leads while identifying their origin.
alter table public.sales_leads
  add column if not exists request_type text not null default 'institution';
