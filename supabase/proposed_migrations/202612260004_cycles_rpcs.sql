-- Incremental Cultivation Cycle & Fish Population RPCs
-- Atomic, deterministic locks, non-negative population, idempotent, audit-logged.
-- Does NOT drop tables, disable RLS, or alter existing baseline migrations.
-- Run in Supabase SQL Editor on CakraSmart (jgskbifxwsgofhemgrdw).

begin;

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
