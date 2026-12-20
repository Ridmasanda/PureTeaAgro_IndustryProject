create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 100),
  nic text check (nic is null or char_length(nic) <= 20),
  mobile text check (mobile is null or char_length(mobile) <= 20),
  email text not null unique check (char_length(email) <= 254),
  password_hash text not null,
  role text not null check (
    role in (
      'administrator',
      'farmer',
      'tea-inspector',
      'field-officer',
      'factory-officer',
      'leaf-collector'
    )
  ),
  address text check (address is null or char_length(address) <= 250),
  organization text check (organization is null or char_length(organization) <= 150),
  district text check (district is null or char_length(district) <= 100),
  designation text check (designation is null or char_length(designation) <= 100),
  inspector_id text unique check (inspector_id is null or char_length(inspector_id) <= 100),
  employee_id text unique check (employee_id is null or char_length(employee_id) <= 100),
  factory text check (factory is null or char_length(factory) <= 150),
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected', 'suspended')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
before update on public.users
for each row
execute function public.set_updated_at();
