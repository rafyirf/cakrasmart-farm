-- Incremental Inventory & Receipt RPCs (atomic, MWA, balanced double-entry, idempotent).
-- Does NOT drop tables, disable RLS, or alter existing baseline migrations.
-- Run in Supabase SQL Editor on CakraSmart (jgskbifxwsgofhemgrdw).

begin;

-- 1. Safe operator-accessible inventory quantity list (NO cost/value columns leaked)
create or replace function public.list_inventory_qty_safe(p_farm uuid)
returns table (
  item_id uuid,
  sku text,
  kind text,
  name text,
  unit_code text,
  location_id uuid,
  location_code text,
  location_name text,
  qty numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_farm, false) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return query
    select
      b.item_id,
      i.sku,
      i.kind,
      i.name,
      u.code as unit_code,
      b.location_id,
      l.code as location_code,
      l.name as location_name,
      b.qty
    from public.inventory_balances b
    join public.master_items i on i.farm_id = b.farm_id and i.id = b.item_id
    join public.master_units u on u.farm_id = i.farm_id and u.id = i.base_unit_id
    join public.inventory_locations l on l.farm_id = b.farm_id and l.id = b.location_id
    where b.farm_id = p_farm
    order by i.kind asc, i.sku asc, l.code asc;
end;
$$;

revoke all on function public.list_inventory_qty_safe(uuid) from public, anon, authenticated;
grant execute on function public.list_inventory_qty_safe(uuid) to authenticated;

-- 2. Owner-only helper: bootstrap standard COA & open accounting period for a year (idempotent)
create or replace function public.bootstrap_accounting_defaults(
  p_farm uuid,
  p_year integer default 2026
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_start date;
  v_end date;
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_year is null or p_year not between 2020 and 2100 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  insert into public.chart_of_accounts(farm_id, created_by, code, name, kind, active)
  select p_farm, v_actor, v.code, v.name, v.kind, true
  from (values
    ('1100', 'Kas', 'asset'),
    ('1200', 'Persediaan bahan', 'asset'),
    ('1300', 'WIP ikan hidup', 'asset'),
    ('1400', 'Persediaan hasil panen', 'asset'),
    ('1500', 'Aset tetap', 'asset'),
    ('1590', 'Akumulasi penyusutan', 'asset'),
    ('2100', 'Utang usaha', 'liability'),
    ('3100', 'Modal', 'equity'),
    ('4100', 'Penjualan ikan', 'revenue'),
    ('5100', 'HPP ikan terjual', 'expense'),
    ('6100', 'Biaya operasional umum', 'expense')
  ) as v(code, name, kind)
  on conflict (farm_id, code) do nothing;

  v_start := make_date(p_year, 1, 1);
  v_end := make_date(p_year, 12, 31);

  if not exists (
    select 1 from public.accounting_periods
    where farm_id = p_farm and daterange(start_date, end_date, '[]') && daterange(v_start, v_end, '[]')
  ) then
    insert into public.accounting_periods(farm_id, created_by, start_date, end_date, status)
    values (p_farm, v_actor, v_start, v_end, 'open');
  end if;

  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, action, after_data)
  values (p_farm, v_actor, 'user', v_actor::text, 'accounting_defaults', 'bootstrapped', jsonb_build_object('year', p_year));

  return jsonb_build_object('success', true, 'year', p_year);
end;
$$;

revoke all on function public.bootstrap_accounting_defaults(uuid, integer) from public, anon, authenticated;
grant execute on function public.bootstrap_accounting_defaults(uuid, integer) to authenticated;

-- 3. Owner-only atomic opening stock posting (Debit 1200 Persediaan / Credit 3100 Modal)
create or replace function public.post_opening_stock(
  p_farm uuid,
  p_item uuid,
  p_location uuid,
  p_qty numeric,
  p_total_value numeric,
  p_event_at timestamptz,
  p_key text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_day date;
  v_qty numeric(18,6);
  v_val numeric(18,2);
  v_unit numeric(18,6);
  v_inv uuid;
  v_eq uuid;
  v_existing public.journal_entries%rowtype;
  v_journal uuid := gen_random_uuid();
  v_bal public.inventory_balances%rowtype;
  v_new_qty numeric(18,6);
  v_new_val numeric(18,2);
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_qty is null or p_qty <= 0 or p_qty > 100000000 or p_qty <> round(p_qty, 6)
     or p_total_value is null or p_total_value <= 0 or p_total_value > 1000000000000
     or p_total_value <> round(p_total_value, 2)
     or p_event_at is null or p_event_at > now() + interval '5 minutes'
     or p_key is null or length(p_key) not between 8 and 128 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  v_qty := p_qty;
  v_val := p_total_value;
  v_unit := round(v_val / v_qty, 6);

  perform pg_advisory_xact_lock(hashtextextended(p_farm::text || ':open:' || p_key, 0));

  select * into v_existing from public.journal_entries
  where farm_id = p_farm and idempotency_key = 'open:' || p_key;
  if found then
    return jsonb_build_object('journal_id', v_existing.id, 'status', v_existing.status, 'duplicate', true);
  end if;

  select (p_event_at at time zone timezone)::date into v_day from public.farms where id = p_farm;
  perform 1 from public.accounting_periods
  where farm_id = p_farm and status = 'open' and v_day between start_date and end_date
  for share;
  if not found then
    raise exception 'PERIOD_NOT_OPEN';
  end if;

  perform 1 from public.master_items where farm_id = p_farm and id = p_item and active;
  if not found then raise exception 'ITEM_INVALID'; end if;

  perform 1 from public.inventory_locations where farm_id = p_farm and id = p_location and active;
  if not found then raise exception 'LOCATION_INVALID'; end if;

  select id into v_inv from public.chart_of_accounts where farm_id = p_farm and code = '1200' and kind = 'asset' and active;
  select id into v_eq from public.chart_of_accounts where farm_id = p_farm and code = '3100' and kind = 'equity' and active;
  if v_inv is null or v_eq is null then raise exception 'COA_MISSING'; end if;

  insert into public.inventory_balances(farm_id, created_by, item_id, location_id, qty, value)
  values (p_farm, v_actor, p_item, p_location, 0, 0)
  on conflict (farm_id, item_id, location_id) do nothing;

  select * into v_bal from public.inventory_balances
  where farm_id = p_farm and item_id = p_item and location_id = p_location
  for update;

  if exists (
    select 1 from public.inventory_movements
    where farm_id = p_farm and item_id = p_item and location_id = p_location and event_at > p_event_at
  ) then
    raise exception 'BACKDATED_MOVEMENT';
  end if;

  v_new_qty := v_bal.qty + v_qty;
  v_new_val := v_bal.value + v_val;

  insert into public.journal_entries(id, farm_id, created_by, code, source_type, source_id, event_at, idempotency_key, status)
  values (v_journal, p_farm, v_actor, 'OPEN-' || v_journal::text, 'opening', v_journal, p_event_at, 'open:' || p_key, 'draft');

  update public.inventory_balances
  set qty = v_new_qty, value = v_new_val
  where farm_id = p_farm and id = v_bal.id;

  insert into public.inventory_movements(
    farm_id, created_by, item_id, location_id, qty_signed, unit_cost, value_signed,
    source_type, source_id, event_at, journal_id
  )
  values (
    p_farm, v_actor, p_item, p_location, v_qty, v_unit, v_val,
    'opening', v_journal, p_event_at, v_journal
  );

  insert into public.journal_lines(farm_id, created_by, journal_id, account_id, debit, credit, description)
  values
    (p_farm, v_actor, v_journal, v_inv, v_val, 0, coalesce(nullif(trim(p_note), ''), 'Stok awal persediaan')),
    (p_farm, v_actor, v_journal, v_eq, 0, v_val, coalesce(nullif(trim(p_note), ''), 'Modal stok awal'));

  update public.journal_entries set status = 'posted', posted_at = now()
  where farm_id = p_farm and id = v_journal;

  perform private.assert_journal_balance(p_farm, v_journal);

  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, after_data)
  values (
    p_farm, v_actor, 'user', v_actor::text, 'inventory_movements', v_journal, 'opening_posted',
    jsonb_build_object('item_id', p_item, 'location_id', p_location, 'qty', v_qty, 'value', v_val)
  );

  return jsonb_build_object(
    'journal_id', v_journal,
    'status', 'posted',
    'duplicate', false,
    'qty_balance', v_new_qty,
    'value_balance', v_new_val,
    'unit_cost_mwa', round(v_new_val / v_new_qty, 6)
  );
end;
$$;

revoke all on function public.post_opening_stock(uuid, uuid, uuid, numeric, numeric, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.post_opening_stock(uuid, uuid, uuid, numeric, numeric, timestamptz, text, text) to authenticated;

-- 4. Owner-only atomic purchase receipt (Debit 1200 Persediaan / Credit 1100 Kas or 2100 Utang)
-- Purchases NEVER immediately count as cultivation expenses (PRD §7.2 & §7.3).
create or replace function public.post_purchase_receipt(
  p_farm uuid,
  p_supplier uuid,
  p_item uuid,
  p_location uuid,
  p_qty_base numeric,
  p_unit_price numeric,
  p_freight_cost numeric default 0,
  p_payment_mode text default 'cash',
  p_event_at timestamptz default now(),
  p_due_date date default null,
  p_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_day date;
  v_qty numeric(18,6);
  v_price numeric(18,6);
  v_freight numeric(18,2);
  v_landed numeric(18,2);
  v_unit_cost numeric(18,6);
  v_inv uuid;
  v_credit_acct uuid;
  v_existing public.journal_entries%rowtype;
  v_purchase uuid := gen_random_uuid();
  v_journal uuid := gen_random_uuid();
  v_bal public.inventory_balances%rowtype;
  v_new_qty numeric(18,6);
  v_new_val numeric(18,2);
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_qty_base is null or p_qty_base <= 0 or p_qty_base > 100000000
     or p_unit_price is null or p_unit_price < 0
     or coalesce(p_freight_cost, 0) < 0
     or p_payment_mode not in ('cash', 'credit')
     or p_event_at is null or p_event_at > now() + interval '5 minutes'
     or p_key is null or length(p_key) not between 8 and 128 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  v_qty := round(p_qty_base, 6);
  v_price := round(p_unit_price, 6);
  v_freight := round(coalesce(p_freight_cost, 0), 2);
  v_landed := round(v_qty * v_price, 2) + v_freight;
  if v_landed <= 0 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;
  v_unit_cost := round(v_landed / v_qty, 6);

  perform pg_advisory_xact_lock(hashtextextended(p_farm::text || ':purchase:' || p_key, 0));

  select * into v_existing from public.journal_entries
  where farm_id = p_farm and idempotency_key = 'purchase:' || p_key;
  if found then
    return jsonb_build_object('journal_id', v_existing.id, 'purchase_id', v_existing.source_id, 'status', v_existing.status, 'duplicate', true);
  end if;

  select (p_event_at at time zone timezone)::date into v_day from public.farms where id = p_farm;
  perform 1 from public.accounting_periods
  where farm_id = p_farm and status = 'open' and v_day between start_date and end_date
  for share;
  if not found then raise exception 'PERIOD_NOT_OPEN'; end if;

  perform 1 from public.master_suppliers where farm_id = p_farm and id = p_supplier and active;
  if not found then raise exception 'SUPPLIER_INVALID'; end if;

  perform 1 from public.master_items where farm_id = p_farm and id = p_item and active;
  if not found then raise exception 'ITEM_INVALID'; end if;

  perform 1 from public.inventory_locations where farm_id = p_farm and id = p_location and active;
  if not found then raise exception 'LOCATION_INVALID'; end if;

  select id into v_inv from public.chart_of_accounts where farm_id = p_farm and code = '1200' and kind = 'asset' and active;
  if p_payment_mode = 'cash' then
    select id into v_credit_acct from public.chart_of_accounts where farm_id = p_farm and code = '1100' and kind = 'asset' and active;
  else
    select id into v_credit_acct from public.chart_of_accounts where farm_id = p_farm and code = '2100' and kind = 'liability' and active;
  end if;
  if v_inv is null or v_credit_acct is null then raise exception 'COA_MISSING'; end if;

  insert into public.inventory_balances(farm_id, created_by, item_id, location_id, qty, value)
  values (p_farm, v_actor, p_item, p_location, 0, 0)
  on conflict (farm_id, item_id, location_id) do nothing;

  select * into v_bal from public.inventory_balances
  where farm_id = p_farm and item_id = p_item and location_id = p_location
  for update;

  if exists (
    select 1 from public.inventory_movements
    where farm_id = p_farm and item_id = p_item and location_id = p_location and event_at > p_event_at
  ) then
    raise exception 'BACKDATED_MOVEMENT';
  end if;

  v_new_qty := v_bal.qty + v_qty;
  v_new_val := v_bal.value + v_landed;

  insert into public.purchase_orders(id, farm_id, created_by, supplier_id, code, event_date, status, total, due_date)
  values (v_purchase, p_farm, v_actor, p_supplier, 'PO-' || left(v_purchase::text, 8), v_day, 'posted', v_landed, p_due_date);

  insert into public.purchase_items(farm_id, created_by, purchase_id, item_id, location_id, qty_base, unit_price, landed_cost)
  values (p_farm, v_actor, v_purchase, p_item, p_location, v_qty, v_price, v_landed);

  if p_payment_mode = 'credit' then
    insert into public.invoices(farm_id, created_by, direction, purchase_id, amount, due_date, status)
    values (p_farm, v_actor, 'payable', v_purchase, v_landed, p_due_date, 'open');
  end if;

  insert into public.journal_entries(id, farm_id, created_by, code, source_type, source_id, event_at, idempotency_key, status)
  values (v_journal, p_farm, v_actor, 'PUR-' || v_purchase::text, 'purchase', v_purchase, p_event_at, 'purchase:' || p_key, 'draft');

  update public.inventory_balances
  set qty = v_new_qty, value = v_new_val
  where farm_id = p_farm and id = v_bal.id;

  insert into public.inventory_movements(
    farm_id, created_by, item_id, location_id, qty_signed, unit_cost, value_signed,
    source_type, source_id, event_at, journal_id
  )
  values (
    p_farm, v_actor, p_item, p_location, v_qty, v_unit_cost, v_landed,
    'purchase', v_purchase, p_event_at, v_journal
  );

  insert into public.journal_lines(farm_id, created_by, journal_id, account_id, debit, credit, description)
  values
    (p_farm, v_actor, v_journal, v_inv, v_landed, 0, 'Penerimaan pembelian persediaan'),
    (p_farm, v_actor, v_journal, v_credit_acct, 0, v_landed, case when p_payment_mode = 'cash' then 'Pembayaran tunai pembelian' else 'Utang usaha pembelian' end);

  update public.journal_entries set status = 'posted', posted_at = now()
  where farm_id = p_farm and id = v_journal;

  perform private.assert_journal_balance(p_farm, v_journal);

  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, after_data)
  values (
    p_farm, v_actor, 'user', v_actor::text, 'purchase_orders', v_purchase, 'posted',
    jsonb_build_object('item_id', p_item, 'qty', v_qty, 'landed_cost', v_landed, 'payment_mode', p_payment_mode)
  );

  return jsonb_build_object(
    'purchase_id', v_purchase,
    'journal_id', v_journal,
    'status', 'posted',
    'duplicate', false,
    'qty_balance', v_new_qty,
    'value_balance', v_new_val,
    'unit_cost_mwa', round(v_new_val / v_new_qty, 6)
  );
end;
$$;

revoke all on function public.post_purchase_receipt(uuid, uuid, uuid, uuid, numeric, numeric, numeric, text, timestamptz, date, text) from public, anon, authenticated;
grant execute on function public.post_purchase_receipt(uuid, uuid, uuid, uuid, numeric, numeric, numeric, text, timestamptz, date, text) to authenticated;

commit;
