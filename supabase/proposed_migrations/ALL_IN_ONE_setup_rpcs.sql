-- ALL-IN-ONE IDEMPOTENT RPC SETUP (0001 + 0002 + 0003 + 0004)
-- Aman dijalankan ulang; tidak menghapus tabel, data, atau mengubah RLS.

begin;

-- DRAFT ONLY â€” DO NOT APPLY BEFORE INSPECTING LIVE SUPABASE DATABASE!
-- Location: supabase/proposed_migrations/ (intentionally outside supabase/migrations/)
-- Purpose: Minimal incremental Phase 1 RPCs preserving deny-by-default RLS.
-- Never drop tables, disable RLS, or rewrite the 3 baseline migrations.

-- 1. Safe owner-only device list (explicitly omits token_hash)
create or replace function public.list_devices_safe(p_farm uuid)
returns table (
  id uuid,
  code text,
  firmware_version text,
  status text,
  last_seen timestamptz,
  config_version integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return query
    select d.id, d.code, d.firmware_version, d.status, d.last_seen, d.config_version
    from public.devices d
    where d.farm_id = p_farm
    order by d.code asc;
end;
$$;

revoke all on function public.list_devices_safe(uuid) from public, anon, authenticated;
grant execute on function public.list_devices_safe(uuid) to authenticated;

-- 2. Owner-only upsert pond (creates or updates pond with audit log; no hard delete)
create or replace function public.upsert_pond(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_name text,
  p_shape text,
  p_diameter_m numeric,
  p_length_m numeric,
  p_width_m numeric,
  p_water_depth_m numeric,
  p_status text default 'empty'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
  v_before jsonb := null;
  v_after jsonb;
  v_action text;
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name), '') = '' then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.ponds (
      farm_id, created_by, code, name, shape,
      diameter_m, length_m, width_m, water_depth_m, status
    )
    values (
      p_farm, v_actor, upper(trim(p_code)), trim(p_name), p_shape,
      case when p_shape = 'round' then p_diameter_m else null end,
      case when p_shape = 'rectangular' then p_length_m else null end,
      case when p_shape = 'rectangular' then p_width_m else null end,
      p_water_depth_m, p_status
    )
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(p.*) into v_before
    from public.ponds p
    where p.farm_id = p_farm and p.id = p_id
    for update;

    if not found then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;

    update public.ponds
    set
      code = upper(trim(p_code)),
      name = trim(p_name),
      shape = p_shape,
      diameter_m = case when p_shape = 'round' then p_diameter_m else null end,
      length_m = case when p_shape = 'rectangular' then p_length_m else null end,
      width_m = case when p_shape = 'rectangular' then p_width_m else null end,
      water_depth_m = p_water_depth_m,
      status = p_status
    where farm_id = p_farm and id = p_id
    returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(p.*) into v_after from public.ponds p where p.farm_id = p_farm and p.id = v_id;

  insert into public.audit_logs (
    farm_id, created_by, actor_type, actor_id, entity_type, entity_id,
    action, before_data, after_data
  )
  values (
    p_farm, v_actor, 'user', v_actor::text, 'ponds', v_id,
    v_action, v_before, v_after
  );

  return jsonb_build_object('id', v_id, 'action', v_action);
end;
$$;

revoke all on function public.upsert_pond(uuid, uuid, text, text, text, numeric, numeric, numeric, numeric, text) from public, anon, authenticated;
grant execute on function public.upsert_pond(uuid, uuid, text, text, text, numeric, numeric, numeric, numeric, text) to authenticated;

-- 3. Sanitized item catalog for non-feed items (owner & operator safe; omits prices)
create or replace function public.list_item_catalog_safe(p_farm uuid, p_kind text default null)
returns table (
  item_id uuid,
  sku text,
  kind text,
  name text,
  unit_code text,
  pack_factor numeric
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
    select i.id, i.sku, i.kind, i.name, u.code, i.pack_factor
    from public.master_items i
    join public.master_units u on u.farm_id = i.farm_id and u.id = i.base_unit_id
    where i.farm_id = p_farm
      and i.active = true
      and (p_kind is null or i.kind = p_kind)
    order by i.kind asc, i.name asc;
end;
$$;

revoke all on function public.list_item_catalog_safe(uuid, text) from public, anon, authenticated;
grant execute on function public.list_item_catalog_safe(uuid, text) to authenticated;


-- Owner-only Master Data CRUD RPCs (additive, preserves deny-by-default RLS).
-- Run in Supabase SQL Editor AFTER 202612260001_phase1_rpcs_draft.sql (or independently).
-- Does NOT drop tables, disable RLS, or alter existing baseline migrations.

-- 1. Fish Types (master_fish_types)
create or replace function public.upsert_master_fish_type(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_species text,
  p_size_label text default null,
  p_default_weight_g numeric default null,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_species), '') = '' then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;
  if p_default_weight_g is not null and p_default_weight_g <= 0 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_fish_types(farm_id, created_by, code, species, size_label, default_weight_g, active)
    values(p_farm, v_actor, upper(trim(p_code)), trim(p_species), nullif(trim(p_size_label), ''), p_default_weight_g, coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_fish_types t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_fish_types
    set code = upper(trim(p_code)), species = trim(p_species),
        size_label = nullif(trim(p_size_label), ''), default_weight_g = p_default_weight_g,
        active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_fish_types t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_fish_types', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_fish_type(uuid, uuid, text, text, text, numeric, boolean) from public, anon, authenticated;
grant execute on function public.upsert_master_fish_type(uuid, uuid, text, text, text, numeric, boolean) to authenticated;

-- 2. Units (master_units)
create or replace function public.upsert_master_unit(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_dimension text,
  p_base_factor numeric default 1,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_dimension), '') = '' or p_base_factor is null or p_base_factor <= 0 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_units(farm_id, created_by, code, dimension, base_factor, active)
    values(p_farm, v_actor, lower(trim(p_code)), lower(trim(p_dimension)), p_base_factor, coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_units t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_units
    set code = lower(trim(p_code)), dimension = lower(trim(p_dimension)),
        base_factor = p_base_factor, active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_units t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_units', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_unit(uuid, uuid, text, text, numeric, boolean) from public, anon, authenticated;
grant execute on function public.upsert_master_unit(uuid, uuid, text, text, numeric, boolean) to authenticated;

-- 3. Inventory Locations (inventory_locations)
create or replace function public.upsert_inventory_location(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_name text,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name), '') = '' then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.inventory_locations(farm_id, created_by, code, name, active)
    values(p_farm, v_actor, upper(trim(p_code)), trim(p_name), coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.inventory_locations t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.inventory_locations
    set code = upper(trim(p_code)), name = trim(p_name), active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.inventory_locations t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'inventory_locations', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_inventory_location(uuid, uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.upsert_inventory_location(uuid, uuid, text, text, boolean) to authenticated;

-- 4. Master Items (feed/seed/treatment/supply)
create or replace function public.upsert_master_item(
  p_farm uuid,
  p_id uuid,
  p_sku text,
  p_kind text,
  p_name text,
  p_base_unit_id uuid,
  p_pack_factor numeric default 1,
  p_protein_pct numeric default null,
  p_reference_price numeric default null,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_sku), '') = '' or coalesce(trim(p_name), '') = ''
     or p_kind not in ('feed', 'seed', 'treatment', 'supply')
     or p_pack_factor is null or p_pack_factor <= 0
     or (p_protein_pct is not null and (p_protein_pct < 0 or p_protein_pct > 100))
     or (p_reference_price is not null and p_reference_price < 0) then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_items(
      farm_id, created_by, sku, kind, name, base_unit_id,
      pack_factor, protein_pct, reference_price, active
    )
    values(
      p_farm, v_actor, upper(trim(p_sku)), p_kind, trim(p_name), p_base_unit_id,
      p_pack_factor, p_protein_pct, p_reference_price, coalesce(p_active, true)
    )
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_items t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_items
    set sku = upper(trim(p_sku)), kind = p_kind, name = trim(p_name),
        base_unit_id = p_base_unit_id, pack_factor = p_pack_factor,
        protein_pct = p_protein_pct, reference_price = p_reference_price,
        active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_items t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_items', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_item(uuid, uuid, text, text, text, uuid, numeric, numeric, numeric, boolean) from public, anon, authenticated;
grant execute on function public.upsert_master_item(uuid, uuid, text, text, text, uuid, numeric, numeric, numeric, boolean) to authenticated;

-- 5. Suppliers (master_suppliers)
create or replace function public.upsert_master_supplier(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_name text,
  p_contact text default null,
  p_address text default null,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name), '') = '' then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_suppliers(farm_id, created_by, code, name, contact, address, active)
    values(p_farm, v_actor, upper(trim(p_code)), trim(p_name), nullif(trim(p_contact), ''), nullif(trim(p_address), ''), coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_suppliers t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_suppliers
    set code = upper(trim(p_code)), name = trim(p_name),
        contact = nullif(trim(p_contact), ''), address = nullif(trim(p_address), ''),
        active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_suppliers t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_suppliers', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_supplier(uuid, uuid, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.upsert_master_supplier(uuid, uuid, text, text, text, text, boolean) to authenticated;

-- 6. Customers (master_customers)
create or replace function public.upsert_master_customer(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_name text,
  p_contact text default null,
  p_address text default null,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name), '') = '' then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_customers(farm_id, created_by, code, name, contact, address, active)
    values(p_farm, v_actor, upper(trim(p_code)), trim(p_name), nullif(trim(p_contact), ''), nullif(trim(p_address), ''), coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_customers t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_customers
    set code = upper(trim(p_code)), name = trim(p_name),
        contact = nullif(trim(p_contact), ''), address = nullif(trim(p_address), ''),
        active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_customers t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_customers', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_customer(uuid, uuid, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.upsert_master_customer(uuid, uuid, text, text, text, text, boolean) to authenticated;

-- 7. Chart of Accounts (chart_of_accounts)
create or replace function public.upsert_chart_of_account(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_name text,
  p_kind text,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name), '') = ''
     or p_kind not in ('asset', 'liability', 'equity', 'revenue', 'expense') then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.chart_of_accounts(farm_id, created_by, code, name, kind, active)
    values(p_farm, v_actor, trim(p_code), trim(p_name), p_kind, coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.chart_of_accounts t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.chart_of_accounts
    set code = trim(p_code), name = trim(p_name), kind = p_kind, active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.chart_of_accounts t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'chart_of_accounts', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_chart_of_account(uuid, uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.upsert_chart_of_account(uuid, uuid, text, text, text, boolean) to authenticated;

-- 8. Categories (master_categories)
create or replace function public.upsert_master_category(
  p_farm uuid,
  p_id uuid,
  p_code text,
  p_name text,
  p_kind text,
  p_default_account_id uuid,
  p_active boolean default true
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name), '') = ''
     or p_kind not in ('expense', 'revenue') or p_default_account_id is null then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_categories(farm_id, created_by, code, name, kind, default_account_id, active)
    values(p_farm, v_actor, upper(trim(p_code)), trim(p_name), p_kind, p_default_account_id, coalesce(p_active, true))
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_categories t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_categories
    set code = upper(trim(p_code)), name = trim(p_name), kind = p_kind,
        default_account_id = p_default_account_id, active = coalesce(p_active, true)
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_categories t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_categories', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_category(uuid, uuid, text, text, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.upsert_master_category(uuid, uuid, text, text, text, uuid, boolean) to authenticated;

-- 9. Cultivation Standards (master_cultivation_standards)
create or replace function public.upsert_master_cultivation_standard(
  p_farm uuid,
  p_id uuid,
  p_fish_type_id uuid,
  p_version integer,
  p_phase text,
  p_effective_from date,
  p_size_min_g numeric default null,
  p_size_max_g numeric default null,
  p_feeding_rate numeric default null,
  p_target_fcr numeric default null,
  p_target_sr numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_before jsonb; v_after jsonb; v_action text;
begin
  if not private.is_member(p_farm, true) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_fish_type_id is null or p_version is null or p_version <= 0
     or coalesce(trim(p_phase), '') = '' or p_effective_from is null then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.master_cultivation_standards(
      farm_id, created_by, fish_type_id, version, phase, effective_from,
      size_min_g, size_max_g, feeding_rate, target_fcr, target_sr
    )
    values(
      p_farm, v_actor, p_fish_type_id, p_version, trim(p_phase), p_effective_from,
      p_size_min_g, p_size_max_g, p_feeding_rate, p_target_fcr, p_target_sr
    )
    returning id into v_id;
    v_action := 'created';
  else
    select to_jsonb(t.*) into v_before from public.master_cultivation_standards t where t.farm_id = p_farm and t.id = p_id for update;
    if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
    update public.master_cultivation_standards
    set fish_type_id = p_fish_type_id, version = p_version, phase = trim(p_phase),
        effective_from = p_effective_from, size_min_g = p_size_min_g, size_max_g = p_size_max_g,
        feeding_rate = p_feeding_rate, target_fcr = p_target_fcr, target_sr = p_target_sr
    where farm_id = p_farm and id = p_id returning id into v_id;
    v_action := 'updated';
  end if;

  select to_jsonb(t.*) into v_after from public.master_cultivation_standards t where t.farm_id = p_farm and t.id = v_id;
  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, before_data, after_data)
  values(p_farm, v_actor, 'user', v_actor::text, 'master_cultivation_standards', v_id, v_action, v_before, v_after);
  return jsonb_build_object('id', v_id, 'action', v_action);
end $$;
revoke all on function public.upsert_master_cultivation_standard(uuid, uuid, uuid, integer, text, date, numeric, numeric, numeric, numeric, numeric) from public, anon, authenticated;
grant execute on function public.upsert_master_cultivation_standard(uuid, uuid, uuid, integer, text, date, numeric, numeric, numeric, numeric, numeric) to authenticated;


-- Incremental Inventory & Receipt RPCs (atomic, MWA, balanced double-entry, idempotent).
-- Does NOT drop tables, disable RLS, or alter existing baseline migrations.
-- Run in Supabase SQL Editor on CakraSmart (jgskbifxwsgofhemgrdw).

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
-- Purchases NEVER immediately count as cultivation expenses (PRD Â§7.2 & Â§7.3).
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


-- Incremental Cultivation Cycle & Fish Population RPCs
-- Atomic, deterministic locks, non-negative population, idempotent, audit-logged.
-- Does NOT drop tables, disable RLS, or alter existing baseline migrations.
-- Run in Supabase SQL Editor on CakraSmart (jgskbifxwsgofhemgrdw).

-- 1. Safe cycle-pond metrics (accessible by owner & operator; NO cost/financial columns)
create or replace function public.list_cycle_pond_metrics(p_farm uuid)
returns table (
  cycle_pond_id uuid,
  cycle_id uuid,
  cycle_code text,
  cycle_status text,
  fish_species text,
  pond_id uuid,
  pond_code text,
  pond_name text,
  start_at timestamptz,
  target_abw_g numeric,
  target_sr numeric,
  target_fcr numeric,
  stocked_count bigint,
  inbound_count bigint,
  outbound_count bigint,
  mortality_count bigint,
  harvest_count bigint,
  adjustment_count bigint,
  current_population bigint,
  start_biomass_kg numeric,
  latest_abw_g numeric,
  latest_sample_at timestamptz,
  total_feed_kg numeric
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
    with ev as (
      select
        e.cycle_pond_id,
        coalesce(sum(case when e.kind = 'stocking' then e.signed_count else 0 end), 0)::bigint as stocked,
        coalesce(sum(case when e.kind = 'transfer_in' then e.signed_count else 0 end), 0)::bigint as inbound,
        coalesce(sum(case when e.kind = 'transfer_out' then -e.signed_count else 0 end), 0)::bigint as outbound,
        coalesce(sum(case when e.kind = 'mortality' then -e.signed_count else 0 end), 0)::bigint as mortality,
        coalesce(sum(case when e.kind = 'harvest' then -e.signed_count else 0 end), 0)::bigint as harvest,
        coalesce(sum(case when e.kind = 'adjustment' then e.signed_count else 0 end), 0)::bigint as adjustment,
        coalesce(sum(e.signed_count), 0)::bigint as net_pop,
        coalesce(sum(case when e.kind = 'stocking' then coalesce(e.biomass_kg, 0) else 0 end), 0) as start_bio
      from public.fish_events e
      where e.farm_id = p_farm
      group by e.cycle_pond_id
    ),
    smp as (
      select distinct on (s.cycle_pond_id)
        s.cycle_pond_id,
        (s.total_g / s.sample_count) as abw_g,
        s.event_at
      from public.fish_sampling s
      where s.farm_id = p_farm
      order by s.cycle_pond_id, s.event_at desc, s.created_at desc
    ),
    fd as (
      select
        f.cycle_pond_id,
        coalesce(sum(f.qty_kg), 0) as feed_kg
      from public.feeding_logs f
      where f.farm_id = p_farm and f.status = 'posted'
      group by f.cycle_pond_id
    )
    select
      cp.id,
      c.id,
      c.code,
      c.status,
      ft.species,
      p.id,
      p.code,
      p.name,
      cp.start_at,
      c.target_abw_g,
      c.target_sr,
      c.target_fcr,
      coalesce(ev.stocked, 0),
      coalesce(ev.inbound, 0),
      coalesce(ev.outbound, 0),
      coalesce(ev.mortality, 0),
      coalesce(ev.harvest, 0),
      coalesce(ev.adjustment, 0),
      coalesce(ev.net_pop, 0),
      coalesce(ev.start_bio, 0),
      smp.abw_g,
      smp.event_at,
      coalesce(fd.feed_kg, 0)
    from public.cycle_ponds cp
    join public.cultivation_cycles c on c.farm_id = cp.farm_id and c.id = cp.cycle_id
    join public.master_fish_types ft on ft.farm_id = c.farm_id and ft.id = c.fish_type_id
    join public.ponds p on p.farm_id = cp.farm_id and p.id = cp.pond_id
    left join ev on ev.cycle_pond_id = cp.id
    left join smp on smp.cycle_pond_id = cp.id
    left join fd on fd.cycle_pond_id = cp.id
    where cp.farm_id = p_farm and cp.status <> 'cancelled'
    order by cp.start_at desc, p.code asc;
end;
$$;

revoke all on function public.list_cycle_pond_metrics(uuid) from public, anon, authenticated;
grant execute on function public.list_cycle_pond_metrics(uuid) to authenticated;

-- 2. Owner-only: create an active cycle & link pond in one transaction
create or replace function public.create_cycle_with_pond(
  p_farm uuid,
  p_code text,
  p_fish_type_id uuid,
  p_pond_id uuid,
  p_start_at timestamptz default now(),
  p_target_abw_g numeric default 125,
  p_target_sr numeric default 90,
  p_target_fcr numeric default 1.2
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_cycle uuid := gen_random_uuid();
  v_cp uuid := gen_random_uuid();
  v_start_date date;
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if coalesce(trim(p_code), '') = '' or p_fish_type_id is null or p_pond_id is null then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  perform 1 from public.master_fish_types where farm_id = p_farm and id = p_fish_type_id and active;
  if not found then raise exception 'FISH_TYPE_INVALID'; end if;

  perform 1 from public.ponds where farm_id = p_farm and id = p_pond_id and status <> 'archived' for update;
  if not found then raise exception 'POND_INVALID'; end if;

  select (coalesce(p_start_at, now()) at time zone timezone)::date into v_start_date
  from public.farms where id = p_farm;

  insert into public.cultivation_cycles(
    id, farm_id, created_by, code, fish_type_id, status,
    planned_start, actual_start, target_abw_g, target_sr, target_fcr
  )
  values (
    v_cycle, p_farm, v_actor, upper(trim(p_code)), p_fish_type_id, 'active',
    v_start_date, v_start_date, p_target_abw_g, p_target_sr, p_target_fcr
  );

  -- Exclusion constraint cycle_pond_no_overlap automatically rejects overlapping active cohorts
  insert into public.cycle_ponds(id, farm_id, created_by, cycle_id, pond_id, start_at, status)
  values (v_cp, p_farm, v_actor, v_cycle, p_pond_id, coalesce(p_start_at, now()), 'active');

  update public.ponds set status = 'active' where farm_id = p_farm and id = p_pond_id;

  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, after_data)
  values (
    p_farm, v_actor, 'user', v_actor::text, 'cultivation_cycles', v_cycle, 'created',
    jsonb_build_object('code', upper(trim(p_code)), 'pond_id', p_pond_id, 'cycle_pond_id', v_cp)
  );

  return jsonb_build_object('cycle_id', v_cycle, 'cycle_pond_id', v_cp, 'status', 'active');
end;
$$;

revoke all on function public.create_cycle_with_pond(uuid, text, uuid, uuid, timestamptz, numeric, numeric, numeric) from public, anon, authenticated;
grant execute on function public.create_cycle_with_pond(uuid, text, uuid, uuid, timestamptz, numeric, numeric, numeric) to authenticated;

-- 3. Owner-only: atomic stocking (fish_events + optional balanced WIP journal if cost > 0)
create or replace function public.post_stocking(
  p_farm uuid,
  p_cycle_pond uuid,
  p_count bigint,
  p_total_biomass_kg numeric,
  p_cost numeric default 0,
  p_payment_mode text default 'cash',
  p_supplier_id uuid default null,
  p_event_at timestamptz default now(),
  p_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_cycle uuid;
  v_day date;
  v_stock uuid := gen_random_uuid();
  v_journal uuid := gen_random_uuid();
  v_wip uuid;
  v_credit uuid;
  v_cost numeric(18,2);
  v_bio numeric(18,6);
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_count is null or p_count <= 0
     or p_total_biomass_kg is null or p_total_biomass_kg <= 0
     or coalesce(p_cost, 0) < 0
     or p_payment_mode not in ('cash', 'credit')
     or p_event_at is null or p_event_at > now() + interval '5 minutes'
     or p_key is null or length(p_key) not between 8 and 128 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  v_cost := round(coalesce(p_cost, 0), 2);
  v_bio := round(p_total_biomass_kg, 6);

  perform pg_advisory_xact_lock(hashtextextended(p_farm::text || ':stock:' || p_key, 0));

  if exists (
    select 1 from public.audit_logs
    where farm_id = p_farm and entity_type = 'stocking_idemp' and reason = p_key
  ) then
    return jsonb_build_object('duplicate', true, 'status', 'posted');
  end if;

  select cp.cycle_id into v_cycle
  from public.cycle_ponds cp
  join public.cultivation_cycles c on c.farm_id = cp.farm_id and c.id = cp.cycle_id
  where cp.farm_id = p_farm and cp.id = p_cycle_pond and cp.status = 'active' and c.status in ('active', 'harvesting')
  for update of cp, c;
  if not found then raise exception 'CYCLE_NOT_ACTIVE'; end if;

  if p_supplier_id is not null then
    perform 1 from public.master_suppliers where farm_id = p_farm and id = p_supplier_id and active;
    if not found then raise exception 'SUPPLIER_INVALID'; end if;
  end if;

  insert into public.stocking_logs(id, farm_id, created_by, cycle_pond_id, count, total_biomass_kg, supplier_id, cost, event_at, status)
  values (v_stock, p_farm, v_actor, p_cycle_pond, p_count, v_bio, p_supplier_id, v_cost, p_event_at, 'posted');

  insert into public.fish_events(farm_id, created_by, cycle_pond_id, kind, signed_count, biomass_kg, source_type, source_id, event_at)
  values (p_farm, v_actor, p_cycle_pond, 'stocking', p_count, v_bio, 'stocking', v_stock, p_event_at);

  if v_cost > 0 then
    select (p_event_at at time zone timezone)::date into v_day from public.farms where id = p_farm;
    perform 1 from public.accounting_periods
    where farm_id = p_farm and status = 'open' and v_day between start_date and end_date
    for share;
    if not found then raise exception 'PERIOD_NOT_OPEN'; end if;

    select id into v_wip from public.chart_of_accounts where farm_id = p_farm and code = '1300' and kind = 'asset' and active;
    if p_payment_mode = 'cash' then
      select id into v_credit from public.chart_of_accounts where farm_id = p_farm and code = '1100' and kind = 'asset' and active;
    else
      select id into v_credit from public.chart_of_accounts where farm_id = p_farm and code = '2100' and kind = 'liability' and active;
    end if;
    if v_wip is null or v_credit is null then raise exception 'COA_MISSING'; end if;

    insert into public.journal_entries(id, farm_id, created_by, code, source_type, source_id, event_at, idempotency_key, status)
    values (v_journal, p_farm, v_actor, 'STK-' || v_stock::text, 'stocking', v_stock, p_event_at, 'stock:' || p_key, 'draft');

    insert into public.journal_lines(farm_id, created_by, journal_id, account_id, debit, credit, cycle_id, cycle_pond_id, description)
    values
      (p_farm, v_actor, v_journal, v_wip, v_cost, 0, v_cycle, p_cycle_pond, 'Tebar bibit ikan'),
      (p_farm, v_actor, v_journal, v_credit, 0, v_cost, null, null, case when p_payment_mode = 'cash' then 'Pembelian bibit tunai' else 'Utang pembelian bibit' end);

    update public.journal_entries set status = 'posted', posted_at = now() where farm_id = p_farm and id = v_journal;
    perform private.assert_journal_balance(p_farm, v_journal);
  else
    v_journal := null;
  end if;

  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, reason, after_data)
  values (
    p_farm, v_actor, 'user', v_actor::text, 'stocking_idemp', v_stock, 'posted', p_key,
    jsonb_build_object('cycle_pond_id', p_cycle_pond, 'count', p_count, 'biomass_kg', v_bio, 'cost', v_cost)
  );

  return jsonb_build_object('stocking_id', v_stock, 'journal_id', v_journal, 'status', 'posted', 'duplicate', false);
end;
$$;

revoke all on function public.post_stocking(uuid, uuid, bigint, numeric, numeric, text, uuid, timestamptz, text) from public, anon, authenticated;
grant execute on function public.post_stocking(uuid, uuid, bigint, numeric, numeric, text, uuid, timestamptz, text) to authenticated;

-- 4. Owner & operator: record fish sampling (ABW = total_g / sample_count)
create or replace function public.post_sampling(
  p_farm uuid,
  p_cycle_pond uuid,
  p_sample_count integer,
  p_total_g numeric,
  p_event_at timestamptz default now(),
  p_method text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid := gen_random_uuid();
begin
  if not private.is_member(p_farm, false) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_sample_count is null or p_sample_count <= 0 or p_total_g is null or p_total_g <= 0 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  perform 1 from public.cycle_ponds cp
  join public.cultivation_cycles c on c.farm_id = cp.farm_id and c.id = cp.cycle_id
  where cp.farm_id = p_farm and cp.id = p_cycle_pond and cp.status = 'active' and c.status in ('active', 'harvesting');
  if not found then raise exception 'CYCLE_NOT_ACTIVE'; end if;

  insert into public.fish_sampling(id, farm_id, created_by, cycle_pond_id, sample_count, total_g, event_at, method, notes)
  values (v_id, p_farm, v_actor, p_cycle_pond, p_sample_count, round(p_total_g, 4), coalesce(p_event_at, now()), nullif(trim(p_method), ''), nullif(trim(p_notes), ''));

  return jsonb_build_object('id', v_id, 'abw_g', round(p_total_g / p_sample_count, 4));
end;
$$;

revoke all on function public.post_sampling(uuid, uuid, integer, numeric, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.post_sampling(uuid, uuid, integer, numeric, timestamptz, text, text) to authenticated;

-- 5. Owner & operator: record mortality (normal mortality creates no extra expense; non-negative population enforced)
create or replace function public.post_mortality(
  p_farm uuid,
  p_cycle_pond uuid,
  p_count bigint,
  p_event_at timestamptz default now(),
  p_cause_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_pop bigint;
begin
  if not private.is_member(p_farm, false) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_count is null or p_count <= 0 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  perform 1 from public.cycle_ponds cp
  join public.cultivation_cycles c on c.farm_id = cp.farm_id and c.id = cp.cycle_id
  where cp.farm_id = p_farm and cp.id = p_cycle_pond and cp.status = 'active' and c.status in ('active', 'harvesting')
  for update of cp;
  if not found then raise exception 'CYCLE_NOT_ACTIVE'; end if;

  select coalesce(sum(signed_count), 0)::bigint into v_pop
  from public.fish_events where farm_id = p_farm and cycle_pond_id = p_cycle_pond;

  if p_count > v_pop then
    raise exception 'INSUFFICIENT_POPULATION';
  end if;

  insert into public.mortality_logs(id, farm_id, created_by, cycle_pond_id, count, cause_note, event_at)
  values (v_id, p_farm, v_actor, p_cycle_pond, p_count, nullif(trim(p_cause_note), ''), coalesce(p_event_at, now()));

  insert into public.fish_events(farm_id, created_by, cycle_pond_id, kind, signed_count, source_type, source_id, event_at)
  values (p_farm, v_actor, p_cycle_pond, 'mortality', -p_count, 'mortality', v_id, coalesce(p_event_at, now()));

  return jsonb_build_object('id', v_id, 'remaining_population', v_pop - p_count);
end;
$$;

revoke all on function public.post_mortality(uuid, uuid, bigint, timestamptz, text) from public, anon, authenticated;
grant execute on function public.post_mortality(uuid, uuid, bigint, timestamptz, text) to authenticated;

-- 6. Atomic fish transfer / grading between ponds (no population duplication, deterministic lock order)
create or replace function public.post_fish_transfer(
  p_farm uuid,
  p_source_cycle_pond uuid,
  p_dest_cycle_pond uuid,
  p_count bigint,
  p_biomass_kg numeric,
  p_event_at timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_pop bigint;
  v_first uuid;
  v_second uuid;
begin
  if not private.is_member(p_farm, true) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_source_cycle_pond is null or p_dest_cycle_pond is null
     or p_source_cycle_pond = p_dest_cycle_pond
     or p_count is null or p_count <= 0
     or p_biomass_kg is null or p_biomass_kg <= 0 then
    raise exception 'INVALID_INPUT' using errcode = '22023';
  end if;

  -- Deterministic lock order to prevent deadlocks on concurrent opposing transfers
  v_first := least(p_source_cycle_pond, p_dest_cycle_pond);
  v_second := greatest(p_source_cycle_pond, p_dest_cycle_pond);
  perform 1 from public.cycle_ponds where farm_id = p_farm and id in (v_first, v_second) and status = 'active' order by id for update;
  if (select count(*) from public.cycle_ponds where farm_id = p_farm and id in (v_first, v_second) and status = 'active') <> 2 then
    raise exception 'CYCLE_NOT_ACTIVE';
  end if;

  select coalesce(sum(signed_count), 0)::bigint into v_pop
  from public.fish_events where farm_id = p_farm and cycle_pond_id = p_source_cycle_pond;
  if p_count > v_pop then
    raise exception 'INSUFFICIENT_POPULATION';
  end if;

  insert into public.fish_transfers(id, farm_id, created_by, source_cycle_pond_id, destination_cycle_pond_id, count, biomass_kg, event_at, status)
  values (v_id, p_farm, v_actor, p_source_cycle_pond, p_dest_cycle_pond, p_count, round(p_biomass_kg, 6), coalesce(p_event_at, now()), 'posted');

  insert into public.fish_events(farm_id, created_by, cycle_pond_id, kind, signed_count, biomass_kg, source_type, source_id, event_at)
  values
    (p_farm, v_actor, p_source_cycle_pond, 'transfer_out', -p_count, round(p_biomass_kg, 6), 'transfer', v_id, coalesce(p_event_at, now())),
    (p_farm, v_actor, p_dest_cycle_pond, 'transfer_in', p_count, round(p_biomass_kg, 6), 'transfer', v_id, coalesce(p_event_at, now()));

  insert into public.audit_logs(farm_id, created_by, actor_type, actor_id, entity_type, entity_id, action, after_data)
  values (p_farm, v_actor, 'user', v_actor::text, 'fish_transfers', v_id, 'posted', jsonb_build_object('count', p_count, 'biomass_kg', p_biomass_kg));

  return jsonb_build_object('id', v_id, 'source_remaining', v_pop - p_count);
end;
$$;

revoke all on function public.post_fish_transfer(uuid, uuid, uuid, bigint, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.post_fish_transfer(uuid, uuid, uuid, bigint, numeric, timestamptz) to authenticated;


commit;

