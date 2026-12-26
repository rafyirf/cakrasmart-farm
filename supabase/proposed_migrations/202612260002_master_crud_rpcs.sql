-- Owner-only Master Data CRUD RPCs (additive, preserves deny-by-default RLS).
-- Run in Supabase SQL Editor AFTER 202612260001_phase1_rpcs_draft.sql (or independently).
-- Does NOT drop tables, disable RLS, or alter existing baseline migrations.

begin;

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

commit;
