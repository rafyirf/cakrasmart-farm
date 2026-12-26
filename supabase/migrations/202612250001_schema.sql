-- Foundation migration. Review/test against disposable Supabase first.
begin;
create extension if not exists btree_gist;
create table public.farms (id uuid primary key default gen_random_uuid(), name text not null, timezone text not null default 'Asia/Jakarta', currency text not null default 'IDR', created_at timestamptz not null default now());
create table public.profiles (user_id uuid primary key references auth.users(id), display_name text not null, created_at timestamptz not null default now());

create table public.farm_members (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  user_id uuid not null references auth.users(id), role text not null check (role in ('owner','operator')), active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,user_id)
);

create table public.ponds (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, shape text not null check(shape in ('round','rectangular')), diameter_m numeric(10,3), length_m numeric(10,3), width_m numeric(10,3), water_depth_m numeric(10,3) not null check(water_depth_m>0), status text not null default 'empty' check(status in ('empty','active','maintenance','archived')),
  unique(farm_id,id),
  unique(farm_id,code),
  check ((shape='round' and diameter_m is not null and diameter_m>0) or (shape='rectangular' and length_m is not null and width_m is not null and length_m>0 and width_m>0))
);

create table public.master_fish_types (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, species text not null, size_label text, default_weight_g numeric(12,4) check(default_weight_g>0), active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.master_units (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, dimension text not null, base_factor numeric(18,6) not null check(base_factor>0), active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.chart_of_accounts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, kind text not null check(kind in ('asset','liability','equity','revenue','expense')), active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  name text not null, account_id uuid not null, active boolean not null default true,
  unique(farm_id,id),
  foreign key(farm_id,account_id) references public.chart_of_accounts(farm_id,id)
);

create table public.master_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  sku text not null, kind text not null check(kind in ('feed','seed','treatment','supply')), name text not null, base_unit_id uuid not null, pack_factor numeric(18,6) not null default 1 check(pack_factor>0), protein_pct numeric(5,2) check(protein_pct between 0 and 100), reference_price numeric(18,2) check(reference_price>=0), active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,sku),
  foreign key(farm_id,base_unit_id) references public.master_units(farm_id,id)
);

create table public.master_suppliers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, contact text, address text, active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.master_customers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, contact text, address text, active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.master_categories (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, kind text not null check(kind in ('expense','revenue')), default_account_id uuid not null, active boolean default true not null,
  unique(farm_id,id),
  unique(farm_id,code),
  foreign key(farm_id,default_account_id) references public.chart_of_accounts(farm_id,id)
);

create table public.master_payment_methods (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, financial_account_id uuid not null, active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code),
  foreign key(farm_id,financial_account_id) references public.financial_accounts(farm_id,id)
);

create table public.master_cultivation_standards (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  fish_type_id uuid not null, version integer not null check(version>0), phase text not null, size_min_g numeric(12,4), size_max_g numeric(12,4), feeding_rate numeric(6,3) check(feeding_rate>=0), target_fcr numeric(8,4) check(target_fcr>0), target_sr numeric(5,2) check(target_sr between 0 and 100), effective_from date not null,
  unique(farm_id,id),
  unique(farm_id,fish_type_id,phase,version),
  foreign key(farm_id,fish_type_id) references public.master_fish_types(farm_id,id)
);

create table public.cultivation_cycles (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, fish_type_id uuid not null, status text not null default 'draft' check(status in ('draft','active','harvesting','pending_close','closed','cancelled')), planned_start date, planned_end date, actual_start date, actual_end date, target_abw_g numeric(12,4) check(target_abw_g>0), target_sr numeric(5,2) check(target_sr between 0 and 100), target_fcr numeric(8,4) check(target_fcr>0),
  unique(farm_id,id),
  unique(farm_id,code),
  foreign key(farm_id,fish_type_id) references public.master_fish_types(farm_id,id)
);

create table public.cycle_ponds (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_id uuid not null, pond_id uuid not null, start_at timestamptz not null, end_at timestamptz, status text not null default 'active' check(status in ('active','closed','cancelled')),
  unique(farm_id,id),
  check(end_at is null or end_at>start_at),
  unique(farm_id,id,cycle_id),
  foreign key(farm_id,cycle_id) references public.cultivation_cycles(farm_id,id),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id)
);

create table public.accounting_periods (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  start_date date not null, end_date date not null, status text not null default 'open' check(status in ('open','closed')), closed_at timestamptz,
  unique(farm_id,id),
  check(end_date>=start_date),
  unique(farm_id,start_date,end_date)
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, source_type text not null, source_id uuid not null, event_at timestamptz not null, status text not null default 'draft' check(status in ('draft','posted','reversed')), idempotency_key text not null, reversed_from uuid, posted_at timestamptz,
  unique(farm_id,id),
  unique(farm_id,code),
  unique(farm_id,source_type,source_id),
  unique(farm_id,idempotency_key),
  unique(farm_id,reversed_from),
  foreign key(farm_id,reversed_from) references public.journal_entries(farm_id,id)
);

create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  journal_id uuid not null, account_id uuid not null, debit numeric(18,2) not null default 0 check(debit>=0), credit numeric(18,2) not null default 0 check(credit>=0), cycle_id uuid, cycle_pond_id uuid, description text,
  unique(farm_id,id),
  check((debit>0 and credit=0) or (credit>0 and debit=0)),
  check(cycle_pond_id is null or cycle_id is not null),
  foreign key (farm_id,cycle_pond_id,cycle_id) references public.cycle_ponds(farm_id,id,cycle_id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id),
  foreign key(farm_id,account_id) references public.chart_of_accounts(farm_id,id),
  foreign key(farm_id,cycle_id) references public.cultivation_cycles(farm_id,id)
);

create table public.inventory_locations (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.inventory_balances (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  item_id uuid not null, location_id uuid not null, qty numeric(18,6) not null default 0 check(qty>=0), value numeric(18,2) not null default 0 check(value>=0),
  unique(farm_id,id),
  unique(farm_id,item_id,location_id),
  check(qty>0 or value=0),
  foreign key(farm_id,item_id) references public.master_items(farm_id,id),
  foreign key(farm_id,location_id) references public.inventory_locations(farm_id,id)
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  item_id uuid not null, location_id uuid not null, qty_signed numeric(18,6) not null check(qty_signed<>0), unit_cost numeric(18,6) not null check(unit_cost>=0), value_signed numeric(18,2) not null, source_type text not null, source_id uuid not null, event_at timestamptz not null, journal_id uuid not null,
  unique(farm_id,id),
  check((qty_signed>0 and value_signed>=0) or (qty_signed<0 and value_signed<=0)),
  unique(farm_id,source_type,source_id,item_id,location_id),
  foreign key(farm_id,item_id) references public.master_items(farm_id,id),
  foreign key(farm_id,location_id) references public.inventory_locations(farm_id,id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id)
);

create table public.stocking_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, count bigint not null check(count>0), total_biomass_kg numeric(18,6) not null check(total_biomass_kg>0), supplier_id uuid, cost numeric(18,2) not null check(cost>=0), event_at timestamptz not null, status text not null default 'draft' check(status in ('draft','posted','reversed')),
  unique(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id),
  foreign key(farm_id,supplier_id) references public.master_suppliers(farm_id,id)
);

create table public.fish_events (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, kind text not null check(kind in ('stocking','mortality','transfer_in','transfer_out','harvest','adjustment','reversal')), signed_count bigint not null check(signed_count<>0), biomass_kg numeric(18,6) check(biomass_kg>=0), source_type text not null, source_id uuid not null, event_at timestamptz not null, posted_at timestamptz not null default now(),
  unique(farm_id,id),
  unique(farm_id,source_type,source_id,cycle_pond_id,kind),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id)
);

create table public.fish_sampling (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, sample_count integer not null check(sample_count>0), total_g numeric(18,4) not null check(total_g>0), event_at timestamptz not null, method text, notes text,
  unique(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id)
);

create table public.fish_transfers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  source_cycle_pond_id uuid not null, destination_cycle_pond_id uuid not null, count bigint not null check(count>0), biomass_kg numeric(18,6) not null check(biomass_kg>0), cost numeric(18,2) check(cost>=0), event_at timestamptz not null, status text not null default 'draft' check(status in ('draft','posted','reversed')),
  unique(farm_id,id),
  check(source_cycle_pond_id<>destination_cycle_pond_id),
  foreign key(farm_id,source_cycle_pond_id) references public.cycle_ponds(farm_id,id),
  foreign key(farm_id,destination_cycle_pond_id) references public.cycle_ponds(farm_id,id)
);

create table public.mortality_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, count bigint not null check(count>0), biomass_kg numeric(18,6) check(biomass_kg>=0), cause_note text, media_path text, event_at timestamptz not null,
  unique(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id)
);

create table public.feeding_schedules (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, item_id uuid not null, time_local time not null, target_rate numeric(6,3) check(target_rate>=0), target_qty_kg numeric(18,6) check(target_qty_kg>=0), active boolean not null default true,
  unique(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id),
  foreign key(farm_id,item_id) references public.master_items(farm_id,id)
);

create table public.feeding_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, item_id uuid not null, location_id uuid not null, qty_kg numeric(18,6) not null check(qty_kg>0), unit_cost numeric(18,6) not null check(unit_cost>=0), cost_total numeric(18,2) not null check(cost_total>=0), response text, event_at timestamptz not null, status text not null default 'posted' check(status in ('draft','posted','reversed')), journal_id uuid, idempotency_key text not null, request_hash text not null,
  unique(farm_id,id),
  unique(farm_id,idempotency_key),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id),
  foreign key(farm_id,item_id) references public.master_items(farm_id,id),
  foreign key(farm_id,location_id) references public.inventory_locations(farm_id,id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id)
);

create table public.treatment_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, item_id uuid not null, location_id uuid not null, qty numeric(18,6) not null check(qty>0), unit_cost numeric(18,6) not null check(unit_cost>=0), event_at timestamptz not null,
  unique(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id),
  foreign key(farm_id,item_id) references public.master_items(farm_id,id),
  foreign key(farm_id,location_id) references public.inventory_locations(farm_id,id)
);

create table public.harvest_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_pond_id uuid not null, count bigint not null check(count>0), count_quality text not null check(count_quality in ('actual','estimated')), net_kg numeric(18,6) not null check(net_kg>0), grade text, event_at timestamptz not null, status text not null default 'draft' check(status in ('draft','posted','reversed')),
  unique(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id)
);

create table public.harvest_lots (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  harvest_id uuid not null, qty_initial_kg numeric(18,6) not null check(qty_initial_kg>0), qty_remaining_kg numeric(18,6) not null check(qty_remaining_kg>=0), cost_remaining numeric(18,2) not null check(cost_remaining>=0),
  unique(farm_id,id),
  check(qty_remaining_kg<=qty_initial_kg),
  check(qty_remaining_kg>0 or cost_remaining=0),
  foreign key(farm_id,harvest_id) references public.harvest_logs(farm_id,id)
);

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  supplier_id uuid not null, code text not null, event_date date not null, status text not null default 'draft' check(status in ('draft','posted','reversed')), total numeric(18,2) not null check(total>=0), due_date date,
  unique(farm_id,id),
  unique(farm_id,code),
  foreign key(farm_id,supplier_id) references public.master_suppliers(farm_id,id)
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  purchase_id uuid not null, item_id uuid not null, location_id uuid not null, qty_base numeric(18,6) not null check(qty_base>0), unit_price numeric(18,6) not null check(unit_price>=0), landed_cost numeric(18,2) not null check(landed_cost>=0),
  unique(farm_id,id),
  foreign key(farm_id,purchase_id) references public.purchase_orders(farm_id,id),
  foreign key(farm_id,item_id) references public.master_items(farm_id,id),
  foreign key(farm_id,location_id) references public.inventory_locations(farm_id,id)
);

create table public.sales_orders (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  customer_id uuid not null, code text not null, event_date date not null, status text not null default 'draft' check(status in ('draft','posted','reversed')), total numeric(18,2) not null check(total>=0), due_date date,
  unique(farm_id,id),
  unique(farm_id,code),
  foreign key(farm_id,customer_id) references public.master_customers(farm_id,id)
);

create table public.sales_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  sale_id uuid not null, harvest_lot_id uuid not null, qty_kg numeric(18,6) not null check(qty_kg>0), price_kg numeric(18,6) not null check(price_kg>=0), discount numeric(18,2) not null default 0 check(discount>=0), cogs numeric(18,2) not null check(cogs>=0),
  unique(farm_id,id),
  check(discount<=qty_kg*price_kg),
  foreign key(farm_id,sale_id) references public.sales_orders(farm_id,id),
  foreign key(farm_id,harvest_lot_id) references public.harvest_lots(farm_id,id)
);

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  source_type text not null, source_id uuid not null, category_id uuid, amount numeric(18,2) not null check(amount>=0), status text not null default 'draft' check(status in ('draft','posted','reversed')), attachment_path text, journal_id uuid,
  unique(farm_id,id),
  unique(farm_id,source_type,source_id),
  foreign key(farm_id,category_id) references public.master_categories(farm_id,id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  direction text not null check(direction in ('receivable','payable')), purchase_id uuid, sale_id uuid, amount numeric(18,2) not null check(amount>=0), due_date date, status text not null default 'open' check(status in ('open','settled','reversed')),
  unique(farm_id,id),
  check((direction='receivable' and sale_id is not null and purchase_id is null) or (direction='payable' and purchase_id is not null and sale_id is null)),
  unique(farm_id,purchase_id),
  unique(farm_id,sale_id),
  foreign key(farm_id,purchase_id) references public.purchase_orders(farm_id,id),
  foreign key(farm_id,sale_id) references public.sales_orders(farm_id,id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  invoice_id uuid not null, account_id uuid not null, amount numeric(18,2) not null check(amount>0), payment_date date not null, journal_id uuid not null,
  unique(farm_id,id),
  foreign key(farm_id,invoice_id) references public.invoices(farm_id,id),
  foreign key(farm_id,account_id) references public.financial_accounts(farm_id,id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id)
);

create table public.cycle_budgets (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_id uuid not null, version integer not null check(version>0), status text not null default 'draft' check(status in ('draft','approved','archived')), approved_at timestamptz,
  unique(farm_id,id),
  unique(farm_id,cycle_id,version),
  foreign key(farm_id,cycle_id) references public.cultivation_cycles(farm_id,id)
);

create table public.cycle_budget_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  budget_id uuid not null, category_id uuid not null, cycle_pond_id uuid, planned_qty numeric(18,6) not null check(planned_qty>=0), planned_unit_cost numeric(18,6) not null check(planned_unit_cost>=0), planned_total numeric(18,2) not null check(planned_total>=0),
  unique(farm_id,id),
  foreign key(farm_id,budget_id) references public.cycle_budgets(farm_id,id),
  foreign key(farm_id,category_id) references public.master_categories(farm_id,id),
  foreign key(farm_id,cycle_pond_id) references public.cycle_ponds(farm_id,id)
);

create table public.cost_pools (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  source_journal_id uuid not null, period_start date not null, period_end date not null, method text not null, amount numeric(18,2) not null check(amount>0), status text not null default 'draft' check(status in ('draft','posted','reversed')),
  unique(farm_id,id),
  check(period_end>=period_start),
  foreign key(farm_id,source_journal_id) references public.journal_entries(farm_id,id)
);

create table public.cycle_cost_allocations (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  pool_id uuid not null, cycle_id uuid not null, cycle_pond_id uuid not null, weight_snapshot numeric(18,6) not null check(weight_snapshot>=0), allocated_value numeric(18,2) not null check(allocated_value>=0), journal_id uuid,
  unique(farm_id,id),
  unique(farm_id,pool_id,cycle_pond_id),
  foreign key(farm_id,cycle_pond_id,cycle_id) references public.cycle_ponds(farm_id,id,cycle_id),
  foreign key(farm_id,pool_id) references public.cost_pools(farm_id,id),
  foreign key(farm_id,cycle_id) references public.cultivation_cycles(farm_id,id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id)
);

create table public.fixed_assets (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, name text not null, cost numeric(18,2) not null check(cost>=0), residual numeric(18,2) not null check(residual>=0), in_service_date date not null, useful_months integer not null check(useful_months>0), pond_id uuid, status text not null default 'active' check(status in ('active','disposed')),
  unique(farm_id,id),
  unique(farm_id,code),
  check(residual<=cost),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id)
);

create table public.asset_depreciations (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  asset_id uuid not null, period date not null, amount numeric(18,2) not null check(amount>=0), journal_id uuid not null,
  unique(farm_id,id),
  unique(farm_id,asset_id,period),
  check(extract(day from period)=1),
  foreign key(farm_id,asset_id) references public.fixed_assets(farm_id,id),
  foreign key(farm_id,journal_id) references public.journal_entries(farm_id,id)
);

create table public.cycle_financial_snapshots (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  cycle_id uuid not null, version integer not null check(version>0), as_of timestamptz not null, status text not null check(status in ('provisional','final')), metrics jsonb not null, approved_by uuid references auth.users(id),
  unique(farm_id,id),
  unique(farm_id,cycle_id,version),
  foreign key(farm_id,cycle_id) references public.cultivation_cycles(farm_id,id)
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  code text not null, firmware_version text, token_hash text, status text not null default 'active' check(status in ('active','revoked','maintenance')), last_seen timestamptz, config_version integer not null default 1,
  unique(farm_id,id),
  unique(farm_id,code)
);

create table public.sensors (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  device_id uuid not null, kind text not null check(kind in ('temperature','ph','tds')), hardware_address text not null, serial text, active boolean not null default true,
  unique(farm_id,id),
  unique(farm_id,device_id,hardware_address),
  foreign key(farm_id,device_id) references public.devices(farm_id,id)
);

create table public.sensor_assignments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  sensor_id uuid not null, pond_id uuid not null, valid_from timestamptz not null, valid_to timestamptz,
  unique(farm_id,id),
  check(valid_to is null or valid_to>valid_from),
  foreign key(farm_id,sensor_id) references public.sensors(farm_id,id),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id)
);

create table public.sensor_calibrations (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  sensor_id uuid not null, version integer not null check(version>0), coefficients jsonb not null, reference_data jsonb not null, calibrated_at timestamptz not null, valid boolean not null default false,
  unique(farm_id,id),
  unique(farm_id,sensor_id,version),
  foreign key(farm_id,sensor_id) references public.sensors(farm_id,id)
);

create table public.sensor_thresholds (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  pond_id uuid not null, parameter text not null check(parameter in ('temperature','ph','tds')), ranges jsonb not null, baseline numeric(18,6), hysteresis numeric(18,6) not null default 0 check(hysteresis>=0), confirm_seconds integer not null default 60 check(confirm_seconds>=0), version integer not null check(version>0), effective_from timestamptz not null,
  unique(farm_id,id),
  unique(farm_id,pond_id,parameter,version),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id)
);

create table public.telemetry_batches (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  device_id uuid not null, batch_id text not null, payload_hash text not null, received_at timestamptz not null default now(),
  unique(farm_id,id),
  unique(farm_id,device_id,batch_id),
  foreign key(farm_id,device_id) references public.devices(farm_id,id)
);

create table public.sensor_readings (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  pond_id uuid not null, device_id uuid not null, measured_at timestamptz not null, received_at timestamptz not null default now(), temperature numeric(9,3), ph numeric(6,3) check(ph between 0 and 14), tds numeric(12,3) check(tds>=0), parameter_status jsonb not null, sensor_ids jsonb not null, calibration_versions jsonb not null default '{}', flags jsonb not null default '{}', bucket_at timestamptz not null,
  unique(farm_id,id),
  unique(farm_id,pond_id,bucket_at),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id),
  foreign key(farm_id,device_id) references public.devices(farm_id,id)
);

create table public.pond_latest (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  pond_id uuid not null, device_id uuid not null, measured_at timestamptz not null, received_at timestamptz not null default now(), temperature numeric(9,3), ph numeric(6,3) check(ph between 0 and 14), tds numeric(12,3) check(tds>=0), parameter_status jsonb not null, sensor_ids jsonb not null, calibration_versions jsonb not null default '{}', flags jsonb not null default '{}',
  unique(farm_id,id),
  unique(farm_id,pond_id),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id),
  foreign key(farm_id,device_id) references public.devices(farm_id,id)
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  pond_id uuid, device_id uuid, parameter text, rule_key text not null, severity text not null check(severity in ('warning','critical','error')), status text not null default 'open' check(status in ('open','acknowledged','resolved')), first_at timestamptz not null, last_at timestamptz not null, acknowledged_at timestamptz, resolved_at timestamptz,
  unique(farm_id,id),
  check(pond_id is not null or device_id is not null),
  foreign key(farm_id,pond_id) references public.ponds(farm_id,id),
  foreign key(farm_id,device_id) references public.devices(farm_id,id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  actor_type text not null, actor_id text, entity_type text not null, entity_id uuid, action text not null, reason text, before_data jsonb, after_data jsonb, occurred_at timestamptz not null default now(),
  unique(farm_id,id)
);

-- Exclusion constraints prevent overlapping active cohorts/periods/assignments.
alter table public.cycle_ponds add constraint cycle_pond_no_overlap exclude using gist (farm_id with =, pond_id with =, tstzrange(start_at,end_at,'[)') with &&) where (status <> 'cancelled');
alter table public.accounting_periods add constraint accounting_period_no_overlap exclude using gist(farm_id with =, daterange(start_date,end_date,'[]') with &&);
alter table public.sensor_assignments add constraint sensor_assignment_no_overlap exclude using gist(farm_id with =,sensor_id with =,tstzrange(valid_from,valid_to,'[)') with &&);
create index fish_events_scope on public.fish_events(farm_id,cycle_pond_id,event_at);
create index sensor_readings_scope on public.sensor_readings(farm_id,pond_id,measured_at desc);
create index journal_entries_scope on public.journal_entries(farm_id,event_at,status);
create index journal_lines_scope on public.journal_lines(farm_id,cycle_id,cycle_pond_id);
create index inventory_movements_scope on public.inventory_movements(farm_id,item_id,location_id,event_at);
create index alerts_scope on public.alerts(farm_id,status,last_at desc);
-- Deny client access even between migrations.
alter table public.farms enable row level security;
alter table public.profiles enable row level security;


alter table public.farm_members enable row level security;

alter table public.ponds enable row level security;

alter table public.master_fish_types enable row level security;

alter table public.master_units enable row level security;

alter table public.chart_of_accounts enable row level security;

alter table public.financial_accounts enable row level security;

alter table public.master_items enable row level security;

alter table public.master_suppliers enable row level security;

alter table public.master_customers enable row level security;

alter table public.master_categories enable row level security;

alter table public.master_payment_methods enable row level security;

alter table public.master_cultivation_standards enable row level security;

alter table public.cultivation_cycles enable row level security;

alter table public.cycle_ponds enable row level security;

alter table public.accounting_periods enable row level security;

alter table public.journal_entries enable row level security;

alter table public.journal_lines enable row level security;

alter table public.inventory_locations enable row level security;

alter table public.inventory_balances enable row level security;

alter table public.inventory_movements enable row level security;

alter table public.stocking_logs enable row level security;

alter table public.fish_events enable row level security;

alter table public.fish_sampling enable row level security;

alter table public.fish_transfers enable row level security;

alter table public.mortality_logs enable row level security;

alter table public.feeding_schedules enable row level security;

alter table public.feeding_logs enable row level security;

alter table public.treatment_logs enable row level security;

alter table public.harvest_logs enable row level security;

alter table public.harvest_lots enable row level security;

alter table public.purchase_orders enable row level security;

alter table public.purchase_items enable row level security;

alter table public.sales_orders enable row level security;

alter table public.sales_items enable row level security;

alter table public.financial_transactions enable row level security;

alter table public.invoices enable row level security;

alter table public.payments enable row level security;

alter table public.cycle_budgets enable row level security;

alter table public.cycle_budget_items enable row level security;

alter table public.cost_pools enable row level security;

alter table public.cycle_cost_allocations enable row level security;

alter table public.fixed_assets enable row level security;

alter table public.asset_depreciations enable row level security;

alter table public.cycle_financial_snapshots enable row level security;

alter table public.devices enable row level security;

alter table public.sensors enable row level security;

alter table public.sensor_assignments enable row level security;

alter table public.sensor_calibrations enable row level security;

alter table public.sensor_thresholds enable row level security;

alter table public.telemetry_batches enable row level security;

alter table public.sensor_readings enable row level security;

alter table public.pond_latest enable row level security;

alter table public.alerts enable row level security;

alter table public.audit_logs enable row level security;

commit;
