begin;

-- =============================================================================
-- FIA'O - database schema for Supabase (PostgreSQL)
--
-- How to use it (new project):
--   Supabase Dashboard > SQL Editor > New query > paste this whole file > Run.
--
-- It is written to be safe to run more than once (IF NOT EXISTS, DROP ... IF
-- EXISTS, CREATE OR REPLACE). If you already have a database created by hand,
-- you do not need to run it again.
--
-- Security model: every table has Row Level Security (RLS). Each merchant can
-- only see and change their own rows (owner_id = auth.uid()).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. PROFILES - one row per merchant (store data + credit rules + preferences)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  store_name text,
  phone text,
  address text,
  ruc text,
  default_credit_limit numeric(10,2) not null default 100,
  default_due_days integer not null default 15,
  auto_block boolean not null default true,
  notifications_enabled boolean not null default true,
  language text not null default 'es',
  updated_at timestamptz default now()
);

-- For databases created before these columns existed (no effect on a new one)
alter table public.profiles add column if not exists default_credit_limit numeric(10,2) not null default 100;
alter table public.profiles add column if not exists default_due_days integer not null default 15;
alter table public.profiles add column if not exists auto_block boolean not null default true;
alter table public.profiles add column if not exists notifications_enabled boolean not null default true;
alter table public.profiles add column if not exists language text not null default 'es';

alter table public.profiles drop constraint if exists profiles_default_limit_check;
alter table public.profiles drop constraint if exists profiles_default_days_check;
alter table public.profiles add constraint profiles_default_limit_check check (default_credit_limit >= 0);
alter table public.profiles add constraint profiles_default_days_check check (default_due_days between 1 and 365);


-- -----------------------------------------------------------------------------
-- 2. CLIENTS - the merchant's customers
-- -----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  phone text,
  credit_limit numeric(10,2) check (credit_limit is null or credit_limit >= 0),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);


-- -----------------------------------------------------------------------------
-- 3. PRODUCTS - inventory
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text,
  price numeric(10,2) not null default 0 check (price >= 0),
  stock numeric(10,2) not null default 0 check (stock >= 0),
  unit text not null default 'unit',
  min_stock numeric(10,2) not null default 0 check (min_stock >= 0),
  image_url text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

-- Prevent new fractional quantities for indivisible units. Legacy rows can still
-- be edited in unrelated fields and corrected one quantity at a time.
create or replace function public.enforce_whole_product_units()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if TG_OP = 'INSERT' then
    if new.unit not in ('lb', 'kg', 'liter')
       and (new.stock <> trunc(new.stock) or new.min_stock <> trunc(new.min_stock)) then
      raise exception 'Stock and minimum stock must be whole numbers for unit %.', new.unit;
    end if;
    return new;
  end if;

  if new.unit not in ('lb', 'kg', 'liter') then
    if new.unit is distinct from old.unit
       and (new.stock <> trunc(new.stock) or new.min_stock <> trunc(new.min_stock)) then
      raise exception 'Correct stock and minimum stock before changing to whole units.';
    end if;
    if new.stock is distinct from old.stock and new.stock <> trunc(new.stock) then
      raise exception 'Stock must be a whole number for unit %.', new.unit;
    end if;
    if new.min_stock is distinct from old.min_stock and new.min_stock <> trunc(new.min_stock) then
      raise exception 'Minimum stock must be a whole number for unit %.', new.unit;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists products_whole_units_guard on public.products;
create trigger products_whole_units_guard
  before insert or update of unit, stock, min_stock on public.products
  for each row execute function public.enforce_whole_product_units();


-- -----------------------------------------------------------------------------
-- 4. CREDIT ENTRIES - every credit ("fiado") and every payment ("pago").
--    A customer's debt is NEVER stored: it is always calculated as
--    sum(fiado) - sum(pago). Entries cannot be edited or deleted (see policies).
-- -----------------------------------------------------------------------------
create table if not exists public.credit_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null,
  kind text not null check (kind in ('fiado', 'pago')),
  amount numeric(10,2) not null check (amount > 0),
  description text,
  due_date date,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  check (kind = 'fiado' or due_date is null),
  foreign key (client_id, owner_id) references public.clients (id, owner_id)
);

-- Products taken in each credit sale (price is saved as it was at that moment)
create table if not exists public.credit_entry_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_id uuid not null,
  product_id uuid,
  product_name text not null,
  quantity numeric(10,2) not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  foreign key (entry_id, owner_id) references public.credit_entries (id, owner_id) on delete cascade,
  foreign key (product_id, owner_id) references public.products (id, owner_id)
);


-- -----------------------------------------------------------------------------
-- 5. REMINDERS - log of payment reminders sent to customers
-- -----------------------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid not null,
  channel text not null default 'whatsapp',
  message text,
  sent_at timestamptz not null default now(),
  foreign key (client_id, owner_id) references public.clients (id, owner_id)
);


-- -----------------------------------------------------------------------------
-- 6. CONTACT MESSAGES - messages sent from the Contact page
-- -----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_messages drop constraint if exists contact_messages_name_len;
alter table public.contact_messages drop constraint if exists contact_messages_email_len;
alter table public.contact_messages drop constraint if exists contact_messages_message_len;
alter table public.contact_messages add constraint contact_messages_name_len check (char_length(trim(name)) between 1 and 100);
alter table public.contact_messages add constraint contact_messages_email_len check (char_length(trim(email)) between 3 and 200);
alter table public.contact_messages add constraint contact_messages_message_len check (char_length(trim(message)) between 10 and 2000);


-- -----------------------------------------------------------------------------
-- 7. INDEXES
-- -----------------------------------------------------------------------------
create index if not exists clients_owner_idx on public.clients (owner_id);
create index if not exists products_owner_idx on public.products (owner_id);
create index if not exists credit_entries_owner_created_idx on public.credit_entries (owner_id, created_at desc);
create index if not exists credit_entries_client_created_idx on public.credit_entries (client_id, created_at desc);


-- -----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY - each merchant only sees their own data
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.products enable row level security;
alter table public.credit_entries enable row level security;
alter table public.credit_entry_items enable row level security;
alter table public.reminders enable row level security;
alter table public.contact_messages enable row level security;

-- profiles
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- clients, products, reminders: full access to your own rows
drop policy if exists "clients_own" on public.clients;
drop policy if exists "products_own" on public.products;
drop policy if exists "reminders_own" on public.reminders;
create policy "clients_own" on public.clients for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "products_own" on public.products for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "reminders_own" on public.reminders for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- credit entries and their items: you can read and add, but NOT edit or delete.
-- (A mistake is fixed with a new entry, so the history stays trustworthy.)
drop policy if exists "credit_entries_select_own" on public.credit_entries;
drop policy if exists "credit_entries_insert_own" on public.credit_entries;
drop policy if exists "credit_entry_items_select_own" on public.credit_entry_items;
drop policy if exists "credit_entry_items_insert_own" on public.credit_entry_items;
create policy "credit_entries_select_own" on public.credit_entries for select using (owner_id = auth.uid());
create policy "credit_entries_insert_own" on public.credit_entries for insert with check (owner_id = auth.uid());
create policy "credit_entry_items_select_own" on public.credit_entry_items for select using (owner_id = auth.uid());
create policy "credit_entry_items_insert_own" on public.credit_entry_items for insert with check (owner_id = auth.uid());

-- contact messages: signed-in users can send and read their own
drop policy if exists "contact_messages_insert_own" on public.contact_messages;
drop policy if exists "contact_messages_select_own" on public.contact_messages;
create policy "contact_messages_insert_own" on public.contact_messages for insert to authenticated with check (user_id = auth.uid());
create policy "contact_messages_select_own" on public.contact_messages for select to authenticated using (user_id = auth.uid());


-- -----------------------------------------------------------------------------
-- 9. VIEW - balance and overdue amount per customer (handy for SQL reports;
--    the app calculates the same numbers in src/lib/credit.js)
-- -----------------------------------------------------------------------------
create or replace view public.client_balances with (security_invoker = true) as
select
  c.id as client_id,
  c.owner_id,
  coalesce(sum(case when e.kind = 'fiado' then e.amount end), 0) as total_fiado,
  coalesce(sum(case when e.kind = 'pago' then e.amount end), 0) as total_pagado,
  coalesce(sum(case when e.kind = 'fiado' then e.amount else -e.amount end), 0) as balance,
  greatest(
    coalesce(sum(case when e.kind = 'fiado'
               and e.due_date < (now() at time zone 'America/Panama')::date
               then e.amount end), 0)
    - coalesce(sum(case when e.kind = 'pago' then e.amount end), 0),
    0
  ) as overdue_balance
from public.clients c
left join public.credit_entries e on e.client_id = c.id
group by c.id, c.owner_id;


-- -----------------------------------------------------------------------------
-- 10. AUTOMATIC PROFILE - create the profile row when someone signs up
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- -----------------------------------------------------------------------------
-- 11. CREDIT RULES - enforced in the database, not only on screen
--     * a payment can never be higher than the current debt
--     * with automatic blocking ON, a credit cannot take a customer over their limit
--     * a credit without due date gets "today + default_due_days" (Panama time)
-- -----------------------------------------------------------------------------
create or replace function public.check_credit_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_fiado numeric(12,2);
  v_pago numeric(12,2);
  v_balance numeric(12,2);
  v_limit numeric(12,2);
  v_auto_block boolean;
  v_days integer;
  v_default_limit numeric(12,2);
  v_archived boolean;
begin
  -- Lock the client row first. The archive trigger also runs while holding this row,
  -- so a concurrent archive and credit cannot pass each other's balance checks.
  select c.archived into v_archived
    from public.clients c
   where c.id = new.client_id
     and c.owner_id = new.owner_id
   for update;

  if not found or coalesce(v_archived, true) then
    raise exception 'Customer not found or already archived.';
  end if;

  -- Then serialize all credit/payment balance calculations for this customer.
  perform pg_advisory_xact_lock(hashtext(new.client_id::text));

  -- Current balance of the customer, not counting this entry
  select coalesce(sum(case when kind = 'fiado' then amount end), 0),
         coalesce(sum(case when kind = 'pago' then amount end), 0)
    into v_fiado, v_pago
    from public.credit_entries
   where client_id = new.client_id and owner_id = new.owner_id;
  v_balance := v_fiado - v_pago;

  if new.kind = 'pago' then
    if new.amount > v_balance then
      raise exception 'The payment (B/. %) is higher than the debt (B/. %).',
        to_char(new.amount, 'FM999990.00'), to_char(v_balance, 'FM999990.00');
    end if;
    return new;
  end if;

  -- It is a credit: merchant settings
  select p.auto_block, p.default_due_days, p.default_credit_limit
    into v_auto_block, v_days, v_default_limit
    from public.profiles p
   where p.id = new.owner_id;
  v_auto_block := coalesce(v_auto_block, true);
  v_days := coalesce(v_days, 15);
  v_default_limit := coalesce(v_default_limit, 100);

  -- Default due date
  if new.due_date is null then
    new.due_date := (now() at time zone 'America/Panama')::date + v_days;
  end if;

  -- Customer limit (or the merchant default if the customer has none)
  select coalesce(c.credit_limit, v_default_limit)
    into v_limit
    from public.clients c
   where c.id = new.client_id and c.owner_id = new.owner_id;

  if v_auto_block and v_balance + new.amount > v_limit then
    raise exception 'Blocked: debt (B/. %) plus this credit (B/. %) is over the limit (B/. %).',
      to_char(v_balance, 'FM999990.00'), to_char(new.amount, 'FM999990.00'), to_char(v_limit, 'FM999990.00');
  end if;

  return new;
end;
$$;

drop trigger if exists credit_entry_rules on public.credit_entries;
create trigger credit_entry_rules
  before insert on public.credit_entries
  for each row execute function public.check_credit_entry();

-- Prevent archiving a customer who still owes money. It uses the same per-customer
-- advisory lock as credit_entry_rules, so a concurrent fiado cannot slip between
-- the balance check and the archive update.
create or replace function public.prevent_client_archive_with_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_balance numeric(12,2);
begin
  if new.archived and not old.archived then
    -- Explicitly hold the client row before the shared balance lock.
    perform 1
      from public.clients c
     where c.id = new.id and c.owner_id = new.owner_id
       for update;
    if not found then
      raise exception 'Customer not found.';
    end if;

    perform pg_advisory_xact_lock(hashtext(new.id::text));

    select coalesce(sum(case when e.kind = 'fiado' then e.amount else -e.amount end), 0)
      into v_balance
      from public.credit_entries e
     where e.client_id = new.id
       and e.owner_id = new.owner_id;

    if v_balance > 0 then
      raise exception 'Cannot archive a customer with an outstanding balance.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists clients_prevent_archive_with_balance on public.clients;
create trigger clients_prevent_archive_with_balance
  before update of archived on public.clients
  for each row execute function public.prevent_client_archive_with_balance();


-- -----------------------------------------------------------------------------
-- 12. CREDIT SALE FROM THE INVENTORY - one atomic step:
--     checks stock, uses the prices stored in the database, creates the credit,
--     saves the products taken and lowers the stock. If anything fails (not
--     enough stock, limit exceeded...) NOTHING is saved.
--     items = [{ "product_id": "<uuid>", "quantity": 2 }, ...]
-- -----------------------------------------------------------------------------
drop function if exists public.register_fiado_sale(uuid, jsonb, date, text);
create or replace function public.register_fiado_sale(
  p_client_id uuid,
  p_items jsonb,
  p_due_date date default null,
  p_note text default null,
  p_request_id uuid default null,
  p_occurred_at timestamptz default null
)
returns uuid
language plpgsql
set search_path = ''
as $register_fiado_sale$
declare
  v_owner uuid := auth.uid();
  v_row record;
  v_prod record;
  v_total numeric(12,2) := 0;
  v_summary text := '';
  v_entry_id uuid;
  v_when timestamptz := least(coalesce(p_occurred_at, now()), now());
  v_due date := p_due_date;
begin
  if v_owner is null then
    raise exception 'Not authenticated.';
  end if;

  -- Toda venta debe llevar una clave. El bloqueo por dueño + clave serializa los reintentos.
  if p_request_id is null then
    raise exception 'An idempotency key is required to register a credit sale.';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_owner::text), hashtext('fiado_sale:' || p_request_id::text));
  select e.id into v_entry_id
    from public.credit_entries e
   where e.id = p_request_id and e.owner_id = v_owner;
  if found then
    return v_entry_id;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one product.';
  end if;
  if not exists (
    select 1 from public.clients c
     where c.id = p_client_id and c.owner_id = v_owner and not c.archived
  ) then
    raise exception 'Customer not found.';
  end if;

  for v_row in
    select (x ->> 'product_id')::uuid as pid, sum((x ->> 'quantity')::numeric) as qty
      from jsonb_array_elements(p_items) as x
     group by 1
     order by 1
  loop
    if v_row.qty is null or v_row.qty <= 0 then
      raise exception 'Quantities must be greater than 0.';
    end if;

    select p.* into v_prod
      from public.products p
     where p.id = v_row.pid and p.owner_id = v_owner and not p.archived
       for update;
    if not found then
      raise exception 'Product not found.';
    end if;
    if v_prod.stock < v_row.qty then
      raise exception 'Not enough stock of %: only % available.', v_prod.name, trim_scale(v_prod.stock);
    end if;

    v_total := v_total + round(v_prod.price * v_row.qty, 2);
    v_summary := v_summary
      || case when v_summary = '' then '' else ', ' end
      || v_prod.name || ' x' || trim_scale(v_row.qty)::text;
  end loop;

  if v_total <= 0 then
    raise exception 'The total must be greater than 0.';
  end if;

  if v_due is null then
    v_due := (v_when at time zone 'America/Panama')::date
      + coalesce((select p.default_due_days from public.profiles p where p.id = v_owner), 15);
  end if;

  insert into public.credit_entries (id, client_id, kind, amount, description, due_date, created_at)
  values (coalesce(p_request_id, gen_random_uuid()), p_client_id, 'fiado', v_total,
          coalesce(nullif(trim(p_note), ''), v_summary), v_due, v_when)
  returning id into v_entry_id;

  for v_row in
    select (x ->> 'product_id')::uuid as pid, sum((x ->> 'quantity')::numeric) as qty
      from jsonb_array_elements(p_items) as x
     group by 1
     order by 1
  loop
    select p.* into v_prod
      from public.products p
     where p.id = v_row.pid and p.owner_id = v_owner;

    insert into public.credit_entry_items (entry_id, product_id, product_name, quantity, unit_price)
    values (v_entry_id, v_prod.id, v_prod.name, v_row.qty, v_prod.price);

    update public.products
       set stock = stock - v_row.qty
     where id = v_prod.id and owner_id = v_owner;
  end loop;

  return v_entry_id;
end;
$register_fiado_sale$;

-- Match the permissions applied by migration 001 and migration 003.
revoke all on function public.register_fiado_sale(uuid, jsonb, date, text, uuid, timestamptz) from public, anon;
grant execute on function public.register_fiado_sale(uuid, jsonb, date, text, uuid, timestamptz) to authenticated;


-- -----------------------------------------------------------------------------
-- 13. CONTACT ANTI-SPAM - one message per minute per user
-- -----------------------------------------------------------------------------
create or replace function public.limit_contact_messages()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.contact_messages m
     where m.user_id = new.user_id
       and m.created_at > now() - interval '1 minute'
  ) then
    raise exception 'Please wait a minute before sending another message.';
  end if;
  return new;
end;
$$;

drop trigger if exists contact_rate_limit on public.contact_messages;
create trigger contact_rate_limit
  before insert on public.contact_messages
  for each row execute function public.limit_contact_messages();


-- =============================================================================
-- 14. OFFLINE SYNC (Android app): versions, history and one function that applies
--     a change safely. Run it from the SQL Editor like the rest of this file.
--     It does not touch existing rows. The app also works WITHOUT this section
--     (it falls back to direct writes), only without central history or
--     conflict detection.
-- =============================================================================

-- 14.1 A version stamp on editable records, to notice when two devices changed the same one
alter table public.clients  add column if not exists updated_at timestamptz not null default now();
alter table public.products add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists clients_touch_updated_at on public.clients;
create trigger clients_touch_updated_at
  before update on public.clients
  for each row execute function public.touch_updated_at();

drop trigger if exists products_touch_updated_at on public.products;
create trigger products_touch_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();


-- 14.2 AUDIT LOG - who did what, when, from which device, old and new values.
--      The id is the id of the operation, generated by the app: the same operation can never be applied twice.
--      There are no UPDATE or DELETE policies: the history cannot be edited or erased from the app.
create table if not exists public.audit_log (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  table_name text not null,
  record_id uuid,
  operation text not null check (operation in ('create', 'update', 'delete')),
  op_type text not null,
  old_values jsonb,
  new_values jsonb,
  device_id text,
  occurred_at timestamptz not null,
  synced_at timestamptz not null default now(),
  status text not null check (status in ('applied', 'conflict', 'rejected')),
  message text
);

create index if not exists audit_log_owner_time_idx on public.audit_log (owner_id, occurred_at desc);
create index if not exists audit_log_record_idx on public.audit_log (owner_id, record_id);

alter table public.audit_log enable row level security;

drop policy if exists audit_log_select_own on public.audit_log;
create policy audit_log_select_own on public.audit_log
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists audit_log_insert_own on public.audit_log;
create policy audit_log_insert_own on public.audit_log
  for insert to authenticated with check (owner_id = auth.uid());


-- 14.3 APPLY ONE CHANGE (used by the Android app for every write)
--      * already received -> answers "duplicate" and applies nothing (safe retries)
--      * the record changed on another device since the user saw it -> "conflict" (nothing is overwritten)
--      * a credit rule says no (limit, payment too high, stock...) -> "rejected" with the reason
--      * otherwise it is applied. In every case the result is written to the audit log.
--      It runs with the caller's permissions, so Row Level Security and the credit rules still apply.
create or replace function public.apply_sync_op(p_op jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_owner  uuid := auth.uid();
  v_id     uuid := nullif(p_op ->> 'id', '')::uuid;
  v_type   text := p_op ->> 'type';
  v_rid    uuid := nullif(p_op ->> 'record_id', '')::uuid;
  v_pay    jsonb := coalesce(p_op -> 'payload', '{}'::jsonb);
  v_base   timestamptz := nullif(p_op ->> 'base_version', '')::timestamptz;
  v_force  boolean := coalesce((p_op ->> 'force')::boolean, false);
  v_when   timestamptz := least(coalesce(nullif(p_op ->> 'occurred_at', '')::timestamptz, now()), now());
  v_table  text;
  v_oper   text;
  v_status text := 'applied';
  v_msg    text;
  v_old    jsonb;
  v_new    jsonb;
  v_prev   record;
begin
  if v_owner is null then
    raise exception 'Not authenticated.';
  end if;
  if v_id is null or v_type is null then
    raise exception 'Invalid operation.';
  end if;

  -- Serialize the idempotency check, the write and its audit row as one unit.
  perform pg_advisory_xact_lock(hashtext(v_owner::text), hashtext(v_id::text));

  -- Already received? (a retry after a lost answer)
  select a.status, a.message into v_prev
    from public.audit_log a
   where a.id = v_id and a.owner_id = v_owner;
  if found then
    return jsonb_build_object(
      'status', case when v_prev.status = 'applied' then 'duplicate' else v_prev.status end,
      'message', v_prev.message
    );
  end if;

  v_table := case split_part(v_type, '.', 1)
    when 'client'   then 'clients'
    when 'product'  then 'products'
    when 'credit'   then 'credit_entries'
    when 'sale'     then 'credit_entries'
    when 'reminder' then 'reminders'
    when 'profile'  then 'profiles'
  end;
  if v_table is null then
    raise exception 'Unknown operation type.';
  end if;
  v_oper := case when v_type like '%.archive' then 'delete'
                 when v_type like '%.update'  then 'update'
                 else 'create' end;

  -- Everything inside this block is undone if a rule rejects the change
  begin
    if v_type = 'client.create' then
      insert into public.clients (id, name, phone, credit_limit)
      values (coalesce(v_rid, gen_random_uuid()), v_pay ->> 'name', nullif(v_pay ->> 'phone', ''), nullif(v_pay ->> 'credit_limit', '')::numeric)
      returning to_jsonb(clients) into v_new;

    elsif v_type in ('client.update', 'client.archive') then
      select to_jsonb(c) into v_old from public.clients c where c.id = v_rid;
      if v_old is null then
        raise exception 'Customer not found.';
      end if;
      if v_type = 'client.update' and not v_force and v_base is not null
         and (v_old ->> 'updated_at')::timestamptz <> v_base then
        v_status := 'conflict';
        v_msg := 'The customer was changed on another device.';
        v_new := v_old;
      elsif v_type = 'client.archive' then
        update public.clients set archived = true where id = v_rid returning to_jsonb(clients) into v_new;
      else
        update public.clients set
          name         = case when v_pay ? 'name' then v_pay ->> 'name' else name end,
          phone        = case when v_pay ? 'phone' then nullif(v_pay ->> 'phone', '') else phone end,
          credit_limit = case when v_pay ? 'credit_limit' then nullif(v_pay ->> 'credit_limit', '')::numeric else credit_limit end
        where id = v_rid
        returning to_jsonb(clients) into v_new;
      end if;

    elsif v_type = 'product.create' then
      insert into public.products (id, name, category, price, stock, unit, min_stock, image_url)
      values (
        coalesce(v_rid, gen_random_uuid()),
        v_pay ->> 'name',
        nullif(v_pay ->> 'category', ''),
        coalesce(nullif(v_pay ->> 'price', '')::numeric, 0),
        coalesce(nullif(v_pay ->> 'stock', '')::numeric, 0),
        coalesce(nullif(v_pay ->> 'unit', ''), 'unit'),
        coalesce(nullif(v_pay ->> 'min_stock', '')::numeric, 0),
        nullif(v_pay ->> 'image_url', '')
      )
      returning to_jsonb(products) into v_new;

    elsif v_type in ('product.update', 'product.archive') then
      select to_jsonb(p) into v_old from public.products p where p.id = v_rid;
      if v_old is null then
        raise exception 'Product not found.';
      end if;
      if v_type = 'product.update' and not v_force and v_base is not null
         and (v_old ->> 'updated_at')::timestamptz <> v_base then
        v_status := 'conflict';
        v_msg := 'The product was changed on another device.';
        v_new := v_old;
      elsif v_type = 'product.archive' then
        update public.products set archived = true where id = v_rid returning to_jsonb(products) into v_new;
      else
        update public.products set
          name      = case when v_pay ? 'name' then v_pay ->> 'name' else name end,
          category  = case when v_pay ? 'category' then nullif(v_pay ->> 'category', '') else category end,
          price     = case when v_pay ? 'price' then (v_pay ->> 'price')::numeric else price end,
          stock     = case when v_pay ? 'stock' then (v_pay ->> 'stock')::numeric else stock end,
          unit      = case when v_pay ? 'unit' then coalesce(nullif(v_pay ->> 'unit', ''), unit) else unit end,
          min_stock = case when v_pay ? 'min_stock' then (v_pay ->> 'min_stock')::numeric else min_stock end,
          image_url = case when v_pay ? 'image_url' then nullif(v_pay ->> 'image_url', '') else image_url end
        where id = v_rid
        returning to_jsonb(products) into v_new;
      end if;

    elsif v_type in ('credit.fiado', 'credit.pago') then
      -- The date of the sale is when it happened on the device (it may have been offline)
      insert into public.credit_entries (id, client_id, kind, amount, description, due_date, created_at)
      values (
        coalesce(v_rid, gen_random_uuid()),
        (v_pay ->> 'client_id')::uuid,
        case when v_type = 'credit.fiado' then 'fiado' else 'pago' end,
        (v_pay ->> 'amount')::numeric,
        nullif(v_pay ->> 'description', ''),
        case
          when nullif(v_pay ->> 'due_date', '') is not null then (v_pay ->> 'due_date')::date
          when v_type = 'credit.fiado' then
            (v_when at time zone 'America/Panama')::date
            + coalesce((select p.default_due_days from public.profiles p where p.id = v_owner), 15)
        end,
        v_when
      )
      returning to_jsonb(credit_entries) into v_new;

    elsif v_type = 'sale.fiado' then
      v_rid := public.register_fiado_sale(
        (v_pay ->> 'client_id')::uuid,
        v_pay -> 'items',
        nullif(v_pay ->> 'due_date', '')::date,
        nullif(v_pay ->> 'note', ''),
        v_rid,    -- clave de idempotencia = id de la operación
        v_when    -- fecha original de la venta
      );
      select to_jsonb(e) into v_new from public.credit_entries e where e.id = v_rid;

    elsif v_type = 'reminder.log' then
      insert into public.reminders (id, client_id, channel, message, sent_at)
      values (coalesce(v_rid, gen_random_uuid()), (v_pay ->> 'client_id')::uuid, 'whatsapp', nullif(v_pay ->> 'message', ''), v_when)
      returning to_jsonb(reminders) into v_new;

    elsif v_type = 'profile.update' then
      insert into public.profiles (id) values (v_owner) on conflict (id) do nothing;
      select to_jsonb(p) into v_old from public.profiles p where p.id = v_owner;
      update public.profiles set
        full_name             = case when v_pay ? 'full_name' then v_pay ->> 'full_name' else full_name end,
        store_name            = case when v_pay ? 'store_name' then v_pay ->> 'store_name' else store_name end,
        phone                 = case when v_pay ? 'phone' then v_pay ->> 'phone' else phone end,
        address               = case when v_pay ? 'address' then v_pay ->> 'address' else address end,
        ruc                   = case when v_pay ? 'ruc' then v_pay ->> 'ruc' else ruc end,
        default_credit_limit  = case when v_pay ? 'default_credit_limit' then (v_pay ->> 'default_credit_limit')::numeric else default_credit_limit end,
        default_due_days      = case when v_pay ? 'default_due_days' then (v_pay ->> 'default_due_days')::integer else default_due_days end,
        auto_block            = case when v_pay ? 'auto_block' then (v_pay ->> 'auto_block')::boolean else auto_block end,
        notifications_enabled = case when v_pay ? 'notifications_enabled' then (v_pay ->> 'notifications_enabled')::boolean else notifications_enabled end,
        language              = case when v_pay ? 'language' then v_pay ->> 'language' else language end,
        updated_at            = now()
      where id = v_owner
      returning to_jsonb(profiles) into v_new;
    end if;

    if v_type in ('client.create', 'product.create', 'credit.fiado', 'credit.pago', 'sale.fiado', 'reminder.log') then
      v_rid := coalesce(v_rid, (v_new ->> 'id')::uuid);
    end if;
  exception when others then
    v_status := 'rejected';
    v_msg := sqlerrm;
    v_new := null;
  end;

  insert into public.audit_log
    (id, owner_id, table_name, record_id, operation, op_type, old_values, new_values, device_id, occurred_at, status, message)
  values
    (v_id, v_owner, v_table, v_rid, v_oper, v_type, v_old,
     case when v_status = 'applied' then v_new else v_pay end,
     p_op ->> 'device_id', v_when, v_status, v_msg);

  return jsonb_build_object(
    'status', v_status,
    'message', v_msg,
    'row', case when v_status = 'conflict' then v_new else null end,
    'version', case when v_status = 'applied' then v_new ->> 'updated_at' else null end
  );
end;
$$;

revoke all on function public.apply_sync_op(jsonb) from public;
grant execute on function public.apply_sync_op(jsonb) to authenticated;


-- -----------------------------------------------------------------------------
-- 15. APP RELEASES (Android updates) - the app asks which is the latest version.
--     Anyone can READ published releases; only you (SQL Editor or the server key
--     of the Vercel API) can create them. version_code must grow with every
--     release (it is calculated from package.json: 1.2.3 -> 10203).
-- -----------------------------------------------------------------------------
create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  platform text not null default 'android' check (platform in ('android')),
  version_name text not null,
  version_code integer not null check (version_code > 0),
  apk_url text not null,
  notes_es text,
  notes_en text,
  mandatory boolean not null default false,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  unique (platform, version_code)
);

alter table public.app_releases enable row level security;

drop policy if exists app_releases_read on public.app_releases;
create policy app_releases_read on public.app_releases
  for select to anon, authenticated using (published);

-- Public storage bucket for the APK files (upload them from Supabase > Storage)
insert into storage.buckets (id, name, public)
values ('app-releases', 'app-releases', true)
on conflict (id) do nothing;

-- =============================================================================
-- 16. INTEGRACIÓN HTML: campos usados por los formularios clásicos de FIA'O
-- =============================================================================
alter table public.clients
  add column if not exists email text,
  add column if not exists notes text,
  add column if not exists auto_block boolean;
alter table public.clients alter column auto_block drop default;
alter table public.clients alter column auto_block drop not null;

alter table public.products
  add column if not exists sku text,
  add column if not exists description text;

alter table public.profiles
  add column if not exists store_code text,
  add column if not exists avatar_url text;

-- Código corto y estable del negocio para identificar la tienda en su perfil.
create unique index if not exists profiles_store_code_unique
  on public.profiles (store_code)
  where store_code is not null and length(trim(store_code)) > 0;

create or replace function public.ensure_profile_store_code()
returns trigger
language plpgsql
set search_path = ''
as $ensure_profile_store_code$
begin
  if new.store_code is null or length(trim(new.store_code)) = 0 then
    new.store_code := 'FIAO-' || upper(substr(replace(new.id::text, '-', ''), 1, 12));
  end if;
  return new;
end;
$ensure_profile_store_code$;

drop trigger if exists profiles_store_code_before_write on public.profiles;
create trigger profiles_store_code_before_write
  before insert or update of store_code on public.profiles
  for each row execute function public.ensure_profile_store_code();
revoke all on function public.ensure_profile_store_code() from public, anon, authenticated;
update public.profiles
   set store_code = 'FIAO-' || upper(substr(replace(id::text, '-', ''), 1, 12))
 where store_code is null or length(trim(store_code)) = 0;

alter table public.contact_messages
  add column if not exists subject text;

create unique index if not exists products_owner_sku_unique
  on public.products (owner_id, lower(sku))
  where sku is not null and length(trim(sku)) > 0 and archived = false;

create index if not exists clients_owner_email_idx
  on public.clients (owner_id, lower(email))
  where email is not null;

-- Historial real de cambios en existencias (no se usa localStorage como libro de inventario).
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid,
  product_name text not null,
  movement_type text not null check (movement_type in ('stock_in', 'stock_out', 'adjustment', 'fiado_sale')),
  quantity numeric(10,2) not null check (quantity > 0),
  previous_stock numeric(10,2) not null check (previous_stock >= 0),
  new_stock numeric(10,2) not null check (new_stock >= 0),
  reference text,
  created_at timestamptz not null default now(),
  foreign key (product_id, owner_id) references public.products(id, owner_id)
);

create index if not exists stock_movements_owner_time_idx
  on public.stock_movements (owner_id, created_at desc);
create index if not exists stock_movements_product_time_idx
  on public.stock_movements (owner_id, product_id, created_at desc);

alter table public.stock_movements enable row level security;
drop policy if exists stock_movements_select_own on public.stock_movements;
drop policy if exists stock_movements_insert_own on public.stock_movements;
create policy stock_movements_select_own on public.stock_movements
  for select to authenticated using (owner_id = (select auth.uid()));
create policy stock_movements_insert_own on public.stock_movements
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and (product_id is null or exists (
      select 1 from public.products p
       where p.id = stock_movements.product_id
         and p.owner_id = (select auth.uid())
    ))
  );

-- =============================================================================
-- 17. APLICACIÓN FIFO DE PAGOS
-- Cada abono se distribuye a los fiados pendientes más antiguos en la misma
-- transacción que crea el pago. Una excepción revierte el pago y sus asignaciones.
-- =============================================================================
create table if not exists public.credit_allocations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  payment_id uuid not null,
  credit_entry_id uuid not null,
  amount numeric(10,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  foreign key (payment_id, owner_id)
    references public.credit_entries(id, owner_id) on delete cascade,
  foreign key (credit_entry_id, owner_id)
    references public.credit_entries(id, owner_id) on delete cascade,
  unique (payment_id, credit_entry_id)
);

create index if not exists credit_allocations_owner_credit_idx
  on public.credit_allocations (owner_id, credit_entry_id);
create index if not exists credit_allocations_owner_payment_idx
  on public.credit_allocations (owner_id, payment_id);

alter table public.credit_allocations enable row level security;
drop policy if exists credit_allocations_select_own on public.credit_allocations;
create policy credit_allocations_select_own on public.credit_allocations
  for select to authenticated using (owner_id = (select auth.uid()));

-- No se concede escritura directa a la tabla de asignaciones. Solo el trigger
-- transaccional puede insertarlas.
revoke all on public.credit_allocations from anon, authenticated;
grant select on public.credit_allocations to authenticated;

create or replace function public.allocate_payment_fifo_by_id(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $allocate_payment_fifo$
declare
  v_payment public.credit_entries%rowtype;
  v_remaining numeric(12,2);
  v_open numeric(12,2);
  v_apply numeric(12,2);
  v_credit record;
begin
  select e.* into v_payment
    from public.credit_entries e
   where e.id = p_payment_id and e.kind = 'pago';

  if not found then
    raise exception 'Payment entry not found.';
  end if;

  v_remaining := v_payment.amount - coalesce((
    select sum(a.amount)
      from public.credit_allocations a
     where a.payment_id = v_payment.id
       and a.owner_id = v_payment.owner_id
  ), 0);

  if v_remaining <= 0 then
    return;
  end if;

  -- Orden FIFO estable: fecha/hora del fiado y, en empate, UUID.
  for v_credit in
    select e.id, e.amount,
           e.amount - coalesce(sum(a.amount), 0) as open_amount
      from public.credit_entries e
      left join public.credit_allocations a
        on a.credit_entry_id = e.id and a.owner_id = e.owner_id
     where e.owner_id = v_payment.owner_id
       and e.client_id = v_payment.client_id
       and e.kind = 'fiado'
       and e.created_at <= v_payment.created_at
     group by e.id, e.amount, e.created_at
    having e.amount - coalesce(sum(a.amount), 0) > 0
     order by e.created_at asc, e.id asc
  loop
    exit when v_remaining <= 0;
    v_open := v_credit.open_amount;
    v_apply := least(v_remaining, v_open);
    if v_apply > 0 then
      insert into public.credit_allocations
        (owner_id, payment_id, credit_entry_id, amount)
      values
        (v_payment.owner_id, v_payment.id, v_credit.id, v_apply)
      on conflict (payment_id, credit_entry_id) do update
        set amount = public.credit_allocations.amount + excluded.amount;
      v_remaining := v_remaining - v_apply;
    end if;
  end loop;

  if v_remaining > 0 then
    raise exception 'Payment exceeds the outstanding balance by B/. %.',
      to_char(v_remaining, 'FM999990.00');
  end if;
end;
$allocate_payment_fifo$;

revoke all on function public.allocate_payment_fifo_by_id(uuid) from public, anon, authenticated;

create or replace function public.allocate_new_payment_fifo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $allocate_new_payment_fifo$
begin
  if new.kind = 'pago' then
    perform public.allocate_payment_fifo_by_id(new.id);
  end if;
  return new;
end;
$allocate_new_payment_fifo$;

drop trigger if exists credit_entries_allocate_payment_fifo on public.credit_entries;
create trigger credit_entries_allocate_payment_fifo
  after insert on public.credit_entries
  for each row execute function public.allocate_new_payment_fifo();

revoke all on function public.allocate_new_payment_fifo() from public, anon, authenticated;

-- Reconstruye asignaciones FIFO para pagos históricos, cuando el SQL se aplica a
-- un esquema que ya tenía movimientos. En un proyecto nuevo no hay filas.
do $backfill_fifo$
declare
  v_payment record;
begin
  for v_payment in
    select e.id
      from public.credit_entries e
     where e.kind = 'pago'
       and not exists (
         select 1 from public.credit_allocations a where a.payment_id = e.id
       )
     order by e.created_at asc, e.id asc
  loop
    perform public.allocate_payment_fifo_by_id(v_payment.id);
  end loop;
end;
$backfill_fifo$;

-- El bloqueo por cliente ya se aplica en check_credit_entry. Esta RPC aporta
-- una clave de idempotencia para los formularios web y los reintentos de red.
create or replace function public.register_payment_fifo(
  p_client_id uuid,
  p_amount numeric,
  p_description text default null,
  p_request_id uuid default null,
  p_occurred_at timestamptz default null
)
returns uuid
language plpgsql
set search_path = ''
as $register_payment_fifo$
declare
  v_owner uuid := auth.uid();
  v_existing public.credit_entries%rowtype;
  v_payment_id uuid;
  v_when timestamptz := least(coalesce(p_occurred_at, now()), now());
begin
  if v_owner is null then
    raise exception 'Not authenticated.';
  end if;
  if p_request_id is null then
    raise exception 'An idempotency key is required to register a payment.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Payment amount must be greater than 0.';
  end if;

  perform pg_advisory_xact_lock(
    hashtext(v_owner::text),
    hashtext('payment:' || p_request_id::text)
  );

  select e.* into v_existing
    from public.credit_entries e
   where e.id = p_request_id and e.owner_id = v_owner;

  if found then
    if v_existing.kind <> 'pago' or v_existing.client_id <> p_client_id
       or v_existing.amount <> round(p_amount, 2) then
      raise exception 'The idempotency key was already used for a different operation.';
    end if;
    return v_existing.id;
  end if;

  insert into public.credit_entries
    (id, client_id, kind, amount, description, created_at)
  values
    (p_request_id, p_client_id, 'pago', round(p_amount, 2),
     nullif(trim(p_description), ''), v_when)
  returning id into v_payment_id;

  -- The AFTER INSERT trigger allocates the amount FIFO. Any failure rolls back
  -- this row and all allocations in the same SQL transaction.
  return v_payment_id;
end;
$register_payment_fifo$;

revoke all on function public.register_payment_fifo(uuid, numeric, text, uuid, timestamptz) from public, anon;
grant execute on function public.register_payment_fifo(uuid, numeric, text, uuid, timestamptz) to authenticated;

-- Estados de cada fiado, ya descontando únicamente los abonos que se le asignaron.
create or replace view public.credit_entry_balances
with (security_invoker = true) as
select
  e.id as credit_entry_id,
  e.owner_id,
  e.client_id,
  e.amount as original_amount,
  coalesce(sum(a.amount), 0)::numeric(12,2) as paid_amount,
  greatest(e.amount - coalesce(sum(a.amount), 0), 0)::numeric(12,2) as remaining_amount,
  e.due_date,
  e.created_at,
  e.description,
  case
    when greatest(e.amount - coalesce(sum(a.amount), 0), 0) = 0 then 'paid'
    when e.due_date < (now() at time zone 'America/Panama')::date then 'overdue'
    when coalesce(sum(a.amount), 0) > 0 then 'partial'
    else 'pending'
  end as status
from public.credit_entries e
left join public.credit_allocations a
  on a.credit_entry_id = e.id and a.owner_id = e.owner_id
where e.kind = 'fiado'
group by e.id;

-- La vista anterior se basaba en restar todos los pagos al total vencido, lo que
-- podía mostrar deuda vencida incorrecta. Ahora usa la distribución FIFO real.
create or replace view public.client_balances
with (security_invoker = true) as
select
  c.id as client_id,
  c.owner_id,
  coalesce((
    select sum(e.amount) from public.credit_entries e
     where e.client_id = c.id and e.owner_id = c.owner_id and e.kind = 'fiado'
  ), 0)::numeric(12,2) as total_fiado,
  coalesce((
    select sum(e.amount) from public.credit_entries e
     where e.client_id = c.id and e.owner_id = c.owner_id and e.kind = 'pago'
  ), 0)::numeric(12,2) as total_pagado,
  coalesce((
    select sum(case when e.kind = 'fiado' then e.amount else -e.amount end)
      from public.credit_entries e
     where e.client_id = c.id and e.owner_id = c.owner_id
  ), 0)::numeric(12,2) as balance,
  coalesce((
    select sum(b.remaining_amount)
      from public.credit_entry_balances b
     where b.client_id = c.id and b.owner_id = c.owner_id and b.status = 'overdue'
  ), 0)::numeric(12,2) as overdue_balance
from public.clients c;

grant select on public.credit_entry_balances, public.client_balances to authenticated;

-- =============================================================================
-- 18. VALIDACIÓN DE LÍMITES POR NEGOCIO Y POR CLIENTE
-- =============================================================================
create or replace function public.check_credit_entry()
returns trigger
language plpgsql
set search_path = ''
as $check_credit_entry$
declare
  v_fiado numeric(12,2);
  v_pago numeric(12,2);
  v_balance numeric(12,2);
  v_limit numeric(12,2);
  v_auto_block boolean;
  v_client_auto_block boolean;
  v_days integer;
  v_default_limit numeric(12,2);
  v_archived boolean;
begin
  select c.archived into v_archived
    from public.clients c
   where c.id = new.client_id and c.owner_id = new.owner_id
   for update;

  if not found or coalesce(v_archived, true) then
    raise exception 'Customer not found or already archived.';
  end if;

  perform pg_advisory_xact_lock(hashtext(new.client_id::text));

  select
    coalesce(sum(case when kind = 'fiado' then amount else 0 end), 0),
    coalesce(sum(case when kind = 'pago' then amount else 0 end), 0)
  into v_fiado, v_pago
  from public.credit_entries
  where client_id = new.client_id and owner_id = new.owner_id;

  v_balance := v_fiado - v_pago;

  if new.kind = 'pago' then
    if new.amount > v_balance then
      raise exception 'The payment (B/. %) is higher than the debt (B/. %).',
        to_char(new.amount, 'FM999990.00'), to_char(v_balance, 'FM999990.00');
    end if;
    return new;
  end if;

  select p.auto_block, p.default_due_days, p.default_credit_limit
    into v_auto_block, v_days, v_default_limit
    from public.profiles p
   where p.id = new.owner_id;

  v_auto_block := coalesce(v_auto_block, true);
  v_days := coalesce(v_days, 15);
  v_default_limit := coalesce(v_default_limit, 100);

  if new.due_date is null then
    new.due_date := (now() at time zone 'America/Panama')::date + v_days;
  end if;

  select c.credit_limit, c.auto_block
    into v_limit, v_client_auto_block
    from public.clients c
   where c.id = new.client_id and c.owner_id = new.owner_id;

  -- NULL inherits the business default; 0 means that the customer has no limit.
  v_limit := case when v_limit is null then v_default_limit else v_limit end;
  if coalesce(v_client_auto_block, v_auto_block, true)
     and v_limit > 0 and v_balance + new.amount > v_limit then
    raise exception 'Blocked: debt (B/. %) plus this credit (B/. %) is over the limit (B/. %).',
      to_char(v_balance, 'FM999990.00'), to_char(new.amount, 'FM999990.00'), to_char(v_limit, 'FM999990.00');
  end if;

  return new;
end;
$check_credit_entry$;

drop trigger if exists credit_entry_rules on public.credit_entries;
create trigger credit_entry_rules
  before insert on public.credit_entries
  for each row execute function public.check_credit_entry();

-- =============================================================================
-- 19. VENTA FIADA MIXTA: INVENTARIO + ARTÍCULOS MANUALES EN UNA SOLA TRANSACCIÓN
-- =============================================================================
create or replace function public.register_fiado_sale_mixed(
  p_client_id uuid,
  p_items jsonb default '[]'::jsonb,
  p_manual_items jsonb default '[]'::jsonb,
  p_due_date date default null,
  p_note text default null,
  p_request_id uuid default null,
  p_occurred_at timestamptz default null
)
returns uuid
language plpgsql
set search_path = ''
as $register_fiado_sale_mixed$
declare
  v_owner uuid := auth.uid();
  v_row record;
  v_product public.products%rowtype;
  v_manual jsonb;
  v_total numeric(12,2) := 0;
  v_summary text := '';
  v_entry_id uuid;
  v_when timestamptz := least(coalesce(p_occurred_at, now()), now());
  v_due date := p_due_date;
  v_name text;
  v_qty numeric(10,2);
  v_price numeric(10,2);
begin
  if v_owner is null then
    raise exception 'Not authenticated.';
  end if;
  if p_request_id is null then
    raise exception 'An idempotency key is required to register a sale.';
  end if;

  perform pg_advisory_xact_lock(
    hashtext(v_owner::text),
    hashtext('fiado_sale:' || p_request_id::text)
  );

  select e.id into v_entry_id
    from public.credit_entries e
   where e.id = p_request_id and e.owner_id = v_owner;
  if found then
    if not exists (
      select 1 from public.credit_entries e
       where e.id = v_entry_id and e.kind = 'fiado' and e.client_id = p_client_id
    ) then
      raise exception 'The idempotency key was already used for another operation.';
    end if;
    return v_entry_id;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or p_manual_items is null or jsonb_typeof(p_manual_items) <> 'array' then
    raise exception 'Sale items must be arrays.';
  end if;
  if jsonb_array_length(p_items) + jsonb_array_length(p_manual_items) = 0 then
    raise exception 'Add at least one product.';
  end if;

  if not exists (
    select 1 from public.clients c
     where c.id = p_client_id and c.owner_id = v_owner and not c.archived
  ) then
    raise exception 'Customer not found.';
  end if;

  -- Lock and validate each catalog product before writing anything.
  for v_row in
    select (x ->> 'product_id')::uuid as product_id,
           sum((x ->> 'quantity')::numeric) as quantity
      from jsonb_array_elements(p_items) as x
     group by 1
     order by 1
  loop
    if v_row.product_id is null or v_row.quantity is null or v_row.quantity <= 0 then
      raise exception 'Product quantities must be greater than 0.';
    end if;

    select p.* into v_product
      from public.products p
     where p.id = v_row.product_id
       and p.owner_id = v_owner
       and not p.archived
       for update;

    if not found then
      raise exception 'Product not found.';
    end if;
    if v_product.stock < v_row.quantity then
      raise exception 'Not enough stock of %: only % available.',
        v_product.name, trim_scale(v_product.stock);
    end if;

    v_total := v_total + round(v_product.price * v_row.quantity, 2);
    v_summary := v_summary
      || case when v_summary = '' then '' else ', ' end
      || v_product.name || ' x' || trim_scale(v_row.quantity)::text;
  end loop;

  -- Los artículos manuales quedan en el detalle histórico pero nunca descuentan
  -- inventario; su nombre, cantidad y precio se validan en el servidor.
  for v_manual in select value from jsonb_array_elements(p_manual_items)
  loop
    v_name := nullif(trim(v_manual ->> 'name'), '');
    v_qty := nullif(v_manual ->> 'quantity', '')::numeric;
    v_price := nullif(v_manual ->> 'unit_price', '')::numeric;
    if v_name is null or v_qty is null or v_qty <= 0
       or v_price is null or v_price < 0 then
      raise exception 'Manual sale lines need a name, a positive quantity and a non-negative price.';
    end if;
    v_total := v_total + round(v_price * v_qty, 2);
    v_summary := v_summary
      || case when v_summary = '' then '' else ', ' end
      || v_name || ' x' || trim_scale(v_qty)::text;
  end loop;

  if v_total <= 0 then
    raise exception 'The total must be greater than 0.';
  end if;

  if v_due is null then
    v_due := (v_when at time zone 'America/Panama')::date
      + coalesce((select p.default_due_days from public.profiles p where p.id = v_owner), 15);
  end if;

  insert into public.credit_entries
    (id, client_id, kind, amount, description, due_date, created_at)
  values
    (p_request_id, p_client_id, 'fiado', v_total,
     coalesce(nullif(trim(p_note), ''), v_summary), v_due, v_when)
  returning id into v_entry_id;

  for v_row in
    select (x ->> 'product_id')::uuid as product_id,
           sum((x ->> 'quantity')::numeric) as quantity
      from jsonb_array_elements(p_items) as x
     group by 1
     order by 1
  loop
    select p.* into v_product
      from public.products p
     where p.id = v_row.product_id and p.owner_id = v_owner;

    insert into public.credit_entry_items
      (entry_id, product_id, product_name, quantity, unit_price)
    values
      (v_entry_id, v_product.id, v_product.name, v_row.quantity, v_product.price);

    perform set_config('fiao.stock_context', 'fiado_sale', true);
    update public.products
       set stock = stock - v_row.quantity
     where id = v_product.id and owner_id = v_owner;
    perform set_config('fiao.stock_context', '', true);
  end loop;

  for v_manual in select value from jsonb_array_elements(p_manual_items)
  loop
    insert into public.credit_entry_items
      (entry_id, product_id, product_name, quantity, unit_price)
    values
      (v_entry_id, null, trim(v_manual ->> 'name'),
       (v_manual ->> 'quantity')::numeric, (v_manual ->> 'unit_price')::numeric);
  end loop;

  return v_entry_id;
end;
$register_fiado_sale_mixed$;

revoke all on function public.register_fiado_sale_mixed(uuid, jsonb, jsonb, date, text, uuid, timestamptz) from public, anon;
grant execute on function public.register_fiado_sale_mixed(uuid, jsonb, jsonb, date, text, uuid, timestamptz) to authenticated;

-- =============================================================================
-- 20. ALTA DE PERFIL DESDE METADATOS DE REGISTRO
-- Los metadatos sirven para rellenar campos de perfil, nunca para autorizar RLS.
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $handle_new_user$
begin
  insert into public.profiles (id, full_name, store_name, phone)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'store_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  )
  on conflict (id) do update
    set full_name = coalesce(public.profiles.full_name, excluded.full_name),
        store_name = coalesce(public.profiles.store_name, excluded.store_name),
        phone = coalesce(public.profiles.phone, excluded.phone);
  return new;
end;
$handle_new_user$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- =============================================================================
-- 21. POLÍTICAS EXPLÍCITAS Y PRIVILEGIOS MÍNIMOS
-- =============================================================================
drop policy if exists "clients_own" on public.clients;
create policy "clients_own" on public.clients
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "products_own" on public.products;
create policy "products_own" on public.products
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "reminders_own" on public.reminders;
create policy "reminders_own" on public.reminders
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Solo authenticated puede crear operaciones comerciales. Los movimientos de
-- fiado y pago no se pueden actualizar ni borrar desde el cliente.
drop policy if exists "credit_entries_select_own" on public.credit_entries;
drop policy if exists "credit_entries_insert_own" on public.credit_entries;
create policy "credit_entries_select_own" on public.credit_entries
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "credit_entries_insert_own" on public.credit_entries
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "credit_entry_items_select_own" on public.credit_entry_items;
drop policy if exists "credit_entry_items_insert_own" on public.credit_entry_items;
create policy "credit_entry_items_select_own" on public.credit_entry_items
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "credit_entry_items_insert_own" on public.credit_entry_items
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists contact_messages_insert_public on public.contact_messages;
create policy contact_messages_insert_public on public.contact_messages
  for insert to anon, authenticated
  with check (
    (user_id is null or user_id = (select auth.uid()))
    and char_length(trim(name)) between 1 and 100
    and char_length(trim(email)) between 3 and 200
    and char_length(trim(message)) between 10 and 2000
  );

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.clients to authenticated;
grant select, insert, update on public.products to authenticated;
grant select, insert on public.credit_entries to authenticated;
grant select, insert on public.credit_entry_items to authenticated;
grant select, insert on public.reminders to authenticated;
grant select on public.stock_movements to authenticated;
grant select on public.credit_allocations to authenticated;
grant select, insert on public.contact_messages to anon, authenticated;
grant select, insert on public.audit_log to authenticated;
grant select on public.app_releases to anon, authenticated;
grant select on public.credit_entry_balances, public.client_balances to authenticated;

-- =============================================================================
-- 22. ALMACENAMIENTO DE IMÁGENES
-- =============================================================================
insert into storage.buckets (id, name, public)
values ('fiao-media', 'fiao-media', true)
on conflict (id) do nothing;

drop policy if exists fiao_media_public_read on storage.objects;
create policy fiao_media_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'fiao-media');

drop policy if exists fiao_media_owner_insert on storage.objects;
create policy fiao_media_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fiao-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists fiao_media_owner_update on storage.objects;
create policy fiao_media_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'fiao-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'fiao-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists fiao_media_owner_delete on storage.objects;
create policy fiao_media_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fiao-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Contact messages: rate limit per authenticated user, and per email for guests.
create or replace function public.limit_contact_messages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $limit_contact_messages$
begin
  if exists (
    select 1
      from public.contact_messages m
     where m.created_at > now() - interval '1 minute'
       and (
         (new.user_id is not null and m.user_id = new.user_id)
         or (new.user_id is null and lower(m.email) = lower(new.email))
       )
  ) then
    raise exception 'Please wait a minute before sending another message.';
  end if;
  return new;
end;
$limit_contact_messages$;

drop trigger if exists contact_rate_limit on public.contact_messages;
create trigger contact_rate_limit
  before insert on public.contact_messages
  for each row execute function public.limit_contact_messages();
revoke all on function public.limit_contact_messages() from public, anon, authenticated;

-- End of FIA'O one-shot setup.



-- RPC idempotente para fiados manuales (además de las ventas con inventario).
create or replace function public.register_fiado(
  p_client_id uuid,
  p_amount numeric,
  p_description text default null,
  p_due_date date default null,
  p_request_id uuid default null,
  p_occurred_at timestamptz default null
)
returns uuid
language plpgsql
set search_path = ''
as $register_fiado$
declare
  v_owner uuid := auth.uid();
  v_existing public.credit_entries%rowtype;
  v_id uuid;
  v_when timestamptz := least(coalesce(p_occurred_at, now()), now());
begin
  if v_owner is null then
    raise exception 'Not authenticated.';
  end if;
  if p_request_id is null then
    raise exception 'An idempotency key is required to register a credit.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Credit amount must be greater than 0.';
  end if;

  perform pg_advisory_xact_lock(
    hashtext(v_owner::text),
    hashtext('fiado:' || p_request_id::text)
  );

  select e.* into v_existing
    from public.credit_entries e
   where e.id = p_request_id and e.owner_id = v_owner;

  if found then
    if v_existing.kind <> 'fiado' or v_existing.client_id <> p_client_id
       or v_existing.amount <> round(p_amount, 2) then
      raise exception 'The idempotency key was already used for a different operation.';
    end if;
    return v_existing.id;
  end if;

  insert into public.credit_entries
    (id, client_id, kind, amount, description, due_date, created_at)
  values
    (p_request_id, p_client_id, 'fiado', round(p_amount, 2),
     nullif(trim(p_description), ''), p_due_date, v_when)
  returning id into v_id;

  return v_id;
end;
$register_fiado$;

revoke all on function public.register_fiado(uuid, numeric, text, date, uuid, timestamptz) from public, anon;
grant execute on function public.register_fiado(uuid, numeric, text, date, uuid, timestamptz) to authenticated;

-- Cada modificación de stock deja su movimiento en la misma transacción.
create or replace function public.log_product_stock_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $log_product_stock_change$
declare
  v_context text := nullif(current_setting('fiao.stock_context', true), '');
  v_delta numeric(10,2);
  v_type text;
begin
  if TG_OP = 'INSERT' then
    if new.stock > 0 then
      insert into public.stock_movements
        (owner_id, product_id, product_name, movement_type, quantity,
         previous_stock, new_stock, reference)
      values
        (new.owner_id, new.id, new.name, 'stock_in', new.stock, 0, new.stock, 'Initial stock');
    end if;
    return new;
  end if;

  if new.stock is distinct from old.stock then
    v_delta := abs(new.stock - old.stock);
    v_type := case
      when v_context = 'fiado_sale' then 'fiado_sale'
      when new.stock > old.stock then 'stock_in'
      else 'stock_out'
    end;
    insert into public.stock_movements
      (owner_id, product_id, product_name, movement_type, quantity,
       previous_stock, new_stock, reference)
    values
      (new.owner_id, new.id, new.name, v_type, v_delta,
       old.stock, new.stock,
       case when v_context = 'fiado_sale' then 'Inventory deducted by credit sale' else 'Inventory adjustment' end);
  end if;
  return new;
end;
$log_product_stock_change$;

drop trigger if exists products_log_stock_change on public.products;
create trigger products_log_stock_change
  after insert or update of stock on public.products
  for each row execute function public.log_product_stock_change();

revoke all on function public.log_product_stock_change() from public, anon, authenticated;

commit;
