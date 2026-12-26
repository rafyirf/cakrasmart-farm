-- DRAFT ONLY — DO NOT APPLY BEFORE INSPECTING LIVE SUPABASE DATABASE!
-- Location: supabase/proposed_migrations/ (intentionally outside supabase/migrations/)
-- Purpose: Minimal incremental Phase 1 RPCs preserving deny-by-default RLS.
-- Never drop tables, disable RLS, or rewrite the 3 baseline migrations.

begin;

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

commit;
