-- KOC Live Tracker. Every object is prefixed koc_ because the Supabase project is shared with other tools.

create table if not exists koc_members (
  email text primary key,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create or replace function koc_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from koc_members where email = lower(auth.jwt() ->> 'email'));
$$;

create table if not exists koc_kocs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tiktok_handle text unique,              -- lower case, no @
  kind text not null default 'KOC',
  owner text,
  phone text,
  drive_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists koc_contracts (
  id uuid primary key default gen_random_uuid(),
  koc_id uuid not null references koc_kocs(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  fee_type text not null default 'total' check (fee_type in ('total', 'monthly')),
  fee numeric not null default 0,
  vat_pct numeric not null default 0,
  coms_pct numeric not null default 0,
  ads_pct numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists koc_payments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references koc_contracts(id) on delete cascade,
  label text,
  pay_date date,
  amount numeric not null default 0,
  paid boolean not null default false
);

create table if not exists koc_commitments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references koc_contracts(id) on delete cascade,
  kind text not null check (kind in ('live_exclusive', 'live_dealer', 'video', 'post', 'event')),
  qty numeric not null default 0,
  per text not null default 'month' check (per in ('month', 'contract')),
  hours_per_session numeric,
  slot text,
  days_off text,
  allow_merge boolean not null default false,
  note text
);

create table if not exists koc_samples (
  id uuid primary key default gen_random_uuid(),
  koc_id uuid not null references koc_kocs(id) on delete cascade,
  batch text,
  name text not null,
  qty numeric not null default 1,
  must_return boolean not null default false,
  due_date date,
  returned_qty numeric,
  returned_at date
);

create table if not exists koc_content (
  id uuid primary key default gen_random_uuid(),
  koc_id uuid not null references koc_kocs(id) on delete cascade,
  kind text not null,
  url text not null,
  posted_at date default current_date,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists koc_sessions (
  id uuid primary key default gen_random_uuid(),
  koc_id uuid references koc_kocs(id) on delete set null,
  tiktok_live_id text unique,
  username text,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  cart_minutes integer,                   -- exact minutes with cart, entered by hand
  products_added integer,
  gmv numeric,
  currency text,
  viewers integer,
  session_type text not null default 'unknown' check (session_type in ('exclusive', 'dealer', 'normal', 'unknown')),
  counted boolean not null default true,
  source text not null default 'api' check (source in ('api', 'manual')),
  proof_url text,
  note text,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists koc_sessions_started_idx on koc_sessions (started_at);
create index if not exists koc_sessions_koc_idx on koc_sessions (koc_id);

create table if not exists koc_tiktok_accounts (
  username text primary key,              -- lower case, no @
  koc_id uuid references koc_kocs(id) on delete set null,
  ignored boolean not null default false,
  last_seen_at timestamptz
);

-- Shop tokens: readable by the service role only (no policy for members).
create table if not exists koc_shop_connections (
  shop_id text primary key,
  shop_name text,
  shop_cipher text not null,
  region text,
  access_token text not null,
  access_expires_at timestamptz,
  refresh_token text not null,
  refresh_expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists koc_sync_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  ok boolean not null,
  message text not null
);

create table if not exists koc_settings (
  id integer primary key default 1 check (id = 1),
  cart_rule text not null default 'session' check (cart_rule in ('session', 'manual_first')),
  min_cart_ratio numeric not null default 0.7,
  min_session_minutes integer not null default 10,
  merge_same_day boolean not null default true,
  exclude_outside_contract boolean not null default true
);
insert into koc_settings (id) values (1) on conflict do nothing;

-- Row level security: signed-in members read and write everything except shop tokens.
do $$
declare t text;
begin
  foreach t in array array['koc_kocs','koc_contracts','koc_payments','koc_commitments','koc_samples',
                           'koc_content','koc_sessions','koc_tiktok_accounts','koc_sync_logs','koc_settings','koc_members']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_members', t);
    execute format('create policy %I on %I for all to authenticated using (koc_is_member()) with check (koc_is_member())', t || '_members', t);
  end loop;
end $$;
alter table koc_shop_connections enable row level security;

-- Shop connection status without tokens, for the Connect page.
create or replace view koc_shop_status with (security_invoker = false) as
  select shop_id, shop_name, region, access_expires_at, refresh_expires_at, updated_at
  from koc_shop_connections where koc_is_member();
grant select on koc_shop_status to authenticated;
