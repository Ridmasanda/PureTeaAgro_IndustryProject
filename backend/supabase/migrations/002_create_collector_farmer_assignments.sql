create sequence if not exists public.farmer_code_seq;

alter table public.users
  add column if not exists farmer_code text;

update public.users
set farmer_code = 'FRM-' || lpad(nextval('public.farmer_code_seq')::text, 4, '0')
where role = 'farmer'
  and farmer_code is null;

select setval(
  'public.farmer_code_seq',
  coalesce(max(substring(farmer_code from '^FRM-([0-9]+)$')::bigint), 1),
  count(*) > 0
)
from public.users
where role = 'farmer';

create unique index if not exists users_farmer_code_unique
  on public.users (farmer_code)
  where farmer_code is not null;

create or replace function public.set_farmer_code()
returns trigger
language plpgsql
as $$
begin
  if new.role = 'farmer' and new.farmer_code is null then
    new.farmer_code := 'FRM-' || lpad(nextval('public.farmer_code_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger users_set_farmer_code
before insert on public.users
for each row
execute function public.set_farmer_code();

create table if not exists public.collector_farmer_assignments (
  id uuid primary key default gen_random_uuid(),
  collector_id uuid not null references public.users(id) on delete cascade,
  farmer_id uuid not null references public.users(id) on delete cascade,
  assigned_by uuid references public.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  constraint collector_farmer_assignments_unique unique (collector_id, farmer_id)
);

create index if not exists collector_farmer_assignments_collector_idx
  on public.collector_farmer_assignments (collector_id, assigned_at desc);

alter table public.collector_farmer_assignments enable row level security;
