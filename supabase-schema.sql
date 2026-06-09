create extension if not exists "pgcrypto";

do $$
begin
  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type payment_status as enum ('paid', 'unpaid', 'overdue');
  end if;
end
$$;

create table if not exists borrowers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  contact_number text not null,
  address text not null,
  id_type text,
  id_number text,
  occupation text,
  emergency_contact text,
  id_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  borrower_id uuid not null references borrowers(id) on delete cascade,
  loan_amount numeric(12, 2) not null check (loan_amount >= 0),
  interest_fee numeric(12, 2) not null default 0 check (interest_fee >= 0),
  service_fee numeric(12, 2) not null default 0 check (service_fee >= 0),
  total_payable numeric(12, 2) generated always as (loan_amount + interest_fee + service_fee) stored,
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  outstanding_balance numeric(12, 2) generated always as (
    greatest((loan_amount + interest_fee + service_fee) - amount_paid, 0)
  ) stored,
  loan_date date not null,
  due_date date not null,
  payment_status payment_status not null default 'unpaid',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint due_date_after_loan_date check (due_date >= loan_date)
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references loans(id) on delete cascade,
  payment_date date not null default current_date,
  amount numeric(12, 2) not null check (amount > 0),
  notes text,
  created_at timestamptz not null default now()
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists borrowers_set_updated_at on borrowers;
create trigger borrowers_set_updated_at
before update on borrowers
for each row execute function set_updated_at();

drop trigger if exists loans_set_updated_at on loans;
create trigger loans_set_updated_at
before update on loans
for each row execute function set_updated_at();

create index if not exists borrowers_full_name_idx on borrowers using gin (to_tsvector('simple', full_name));
create index if not exists loans_borrower_id_idx on loans (borrower_id);
create index if not exists loans_loan_date_idx on loans (loan_date);
create index if not exists loans_payment_status_idx on loans (payment_status);

-- Public/internal-use RLS option.
-- For development, you can leave RLS disabled:
alter table borrowers disable row level security;
alter table loans disable row level security;
alter table payments disable row level security;

-- If you enable RLS in Supabase, use these anon policies instead:
-- alter table borrowers enable row level security;
-- alter table loans enable row level security;
-- alter table payments enable row level security;
--
-- create policy "public borrowers select" on borrowers for select to anon using (true);
-- create policy "public borrowers insert" on borrowers for insert to anon with check (true);
-- create policy "public borrowers update" on borrowers for update to anon using (true) with check (true);
-- create policy "public borrowers delete" on borrowers for delete to anon using (true);
--
-- create policy "public loans select" on loans for select to anon using (true);
-- create policy "public loans insert" on loans for insert to anon with check (true);
-- create policy "public loans update" on loans for update to anon using (true) with check (true);
-- create policy "public loans delete" on loans for delete to anon using (true);
--
-- create policy "public payments select" on payments for select to anon using (true);
-- create policy "public payments insert" on payments for insert to anon with check (true);
-- create policy "public payments update" on payments for update to anon using (true) with check (true);
-- create policy "public payments delete" on payments for delete to anon using (true);
