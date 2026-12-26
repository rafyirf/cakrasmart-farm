-- Atomic reference posting for feed; not a complete ERP posting engine.
begin;
-- Deferred balanced-journal invariant. Every posted or reversed entry retains its original lines.
create or replace function private.assert_journal_balance(p_farm uuid,p_journal uuid)
returns void language plpgsql security definer set search_path='' as $$
declare s text; n bigint; d numeric; c numeric;
begin
 select status into s from public.journal_entries where farm_id=p_farm and id=p_journal;
 if s in ('posted','reversed') then
  select count(*),coalesce(sum(debit),0),coalesce(sum(credit),0) into n,d,c
   from public.journal_lines where farm_id=p_farm and journal_id=p_journal;
  if n<2 or d<>c or d<=0 then raise exception 'UNBALANCED_JOURNAL' using errcode='23514'; end if;
 end if;
end $$;
revoke all on function private.assert_journal_balance(uuid,uuid) from public,anon,authenticated;
create or replace function private.check_journal_entry()
returns trigger language plpgsql security definer set search_path='' as $$
begin perform private.assert_journal_balance(new.farm_id,new.id); return null; end $$;
create or replace function private.check_journal_line()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'DELETE' then perform private.assert_journal_balance(new.farm_id,new.journal_id); end if;
 if tg_op<>'INSERT' then perform private.assert_journal_balance(old.farm_id,old.journal_id); end if;
 return null;
end $$;
revoke all on function private.check_journal_entry() from public,anon,authenticated;
revoke all on function private.check_journal_line() from public,anon,authenticated;
create constraint trigger check_entry_balance after insert or update on public.journal_entries
 deferrable initially deferred for each row execute function private.check_journal_entry();
create constraint trigger check_line_balance after insert or update or delete on public.journal_lines
 deferrable initially deferred for each row execute function private.check_journal_line();

-- No update/delete on posted lines (including privileged routine paths).
create or replace function private.guard_journal_line()
returns trigger language plpgsql security definer set search_path='' as $$
declare s text;
begin
 if tg_op<>'INSERT' then
  select status into s from public.journal_entries where farm_id=old.farm_id and id=old.journal_id for update;
  if s<>'draft' then raise exception 'POSTED_JOURNAL_IMMUTABLE'; end if;
 end if;
 if tg_op<>'DELETE' then
  select status into s from public.journal_entries where farm_id=new.farm_id and id=new.journal_id for update;
  if s<>'draft' then raise exception 'POSTED_JOURNAL_IMMUTABLE'; end if;
  return new;
 end if;
 return old;
end $$;
revoke all on function private.guard_journal_line() from public,anon,authenticated;
create trigger guard_journal_line before insert or update or delete on public.journal_lines for each row execute function private.guard_journal_line();

-- No destructive update or delete on posted header. Reversal stored as a new entry.
create or replace function private.guard_journal_header()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status<>'draft' then raise exception 'POSTED_JOURNAL_IMMUTABLE'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function private.guard_journal_header() from public,anon,authenticated;
create trigger guard_journal_header before update or delete on public.journal_entries for each row execute function private.guard_journal_header();

create or replace function public.post_feeding(
 p_farm uuid, p_cycle_pond uuid, p_item uuid, p_location uuid,
 p_qty numeric, p_event_at timestamptz, p_key text, p_response text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_actor uuid:=auth.uid(); v_owner boolean; v_day date; v_cycle uuid; v_start timestamptz;
 v_qty numeric(18,6); v_cost numeric(18,2); v_unit numeric(18,6);
 v_bal public.inventory_balances%rowtype;
 v_existing public.feeding_logs%rowtype;
 v_event uuid:=gen_random_uuid(); v_journal uuid:=gen_random_uuid();
 v_wip uuid; v_inv uuid; v_hash text; v_result jsonb;
begin
 if not private.is_member(p_farm,false) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 v_owner:=private.is_member(p_farm,true);
 if p_qty is null or p_qty<=0 or p_qty>100000000 or p_qty<>round(p_qty,6)
 or p_event_at is null or p_event_at>now()+interval '5 minutes'
 or p_key is null or length(p_key) not between 8 and 128
 or length(coalesce(p_response,''))>500 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 v_qty:=p_qty;
 -- Request hash is for equality, not credential security. UTC canonical timestamp.
 v_hash:=md5(jsonb_build_array(p_farm,p_cycle_pond,p_item,p_location,v_qty,
 to_char(p_event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US'),p_response)::text);
 perform pg_advisory_xact_lock(hashtextextended(p_farm::text||':feed:'||p_key,0));
 select * into v_existing from public.feeding_logs where farm_id=p_farm and idempotency_key=p_key;
 if found then
  if v_existing.request_hash<>v_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
  v_result:=jsonb_build_object('event_id',v_existing.id,'journal_id',v_existing.journal_id,'status',v_existing.status,'duplicate',true);
  if v_owner then v_result:=v_result||jsonb_build_object('actual_cost',v_existing.cost_total); end if;
  return v_result;
 end if;
 select c.id,cp.start_at into v_cycle,v_start from public.cycle_ponds cp
 join public.cultivation_cycles c on c.farm_id=cp.farm_id and c.id=cp.cycle_id
 where cp.farm_id=p_farm and cp.id=p_cycle_pond and cp.status='active'
 and c.status in ('active','harvesting') and (cp.end_at is null or p_event_at<cp.end_at)
 for update of cp,c;
 if not found or p_event_at<v_start then raise exception 'CYCLE_NOT_ACTIVE'; end if;
 select (p_event_at at time zone timezone)::date into v_day from public.farms where id=p_farm;
 perform 1 from public.accounting_periods where farm_id=p_farm and status='open'
 and v_day between start_date and end_date for update;
 if not found then raise exception 'PERIOD_NOT_OPEN'; end if;
 perform 1 from public.master_items i join public.master_units u on u.farm_id=i.farm_id and u.id=i.base_unit_id
 where i.farm_id=p_farm and i.id=p_item and i.kind='feed' and i.active and u.active and u.code='kg';
 if not found then raise exception 'FEED_SKU_INVALID'; end if;
 perform 1 from public.inventory_locations where farm_id=p_farm and id=p_location and active;
 if not found then raise exception 'LOCATION_INVALID'; end if;
 select * into v_bal from public.inventory_balances
 where farm_id=p_farm and item_id=p_item and location_id=p_location for update;
 if not found or v_bal.qty<v_qty then raise exception 'INSUFFICIENT_STOCK'; end if;
 -- No retroactive re-costing in this reference. Reversal/re-cost flow is a later RPC.
 if exists(select 1 from public.inventory_movements where farm_id=p_farm and item_id=p_item
 and location_id=p_location and event_at>p_event_at) then raise exception 'BACKDATED_MOVEMENT'; end if;
 v_unit:=round(v_bal.value/v_bal.qty,6);
 v_cost:=case when v_qty=v_bal.qty then v_bal.value else round(v_qty*(v_bal.value/v_bal.qty),2) end;
 -- Zero-cost issue requires explicit nonfinancial movement design; reject rather than post zero journal.
 if v_cost<=0 then raise exception 'ZERO_COST_REQUIRES_APPROVED_FLOW'; end if;
 select id into v_wip from public.chart_of_accounts where farm_id=p_farm and code='1300' and kind='asset' and active;
 select id into v_inv from public.chart_of_accounts where farm_id=p_farm and code='1200' and kind='asset' and active;
 if v_wip is null or v_inv is null then raise exception 'COA_MISSING'; end if;
 insert into public.journal_entries(id,farm_id,created_by,code,source_type,source_id,event_at,idempotency_key,status)
 values(v_journal,p_farm,v_actor,'FEED-'||v_event::text,'feeding',v_event,p_event_at,'feed:'||p_key,'draft');
 insert into public.feeding_logs(id,farm_id,created_by,cycle_pond_id,item_id,location_id,qty_kg,unit_cost,cost_total,response,event_at,status,journal_id,idempotency_key,request_hash)
 values(v_event,p_farm,v_actor,p_cycle_pond,p_item,p_location,v_qty,v_unit,v_cost,p_response,p_event_at,'posted',v_journal,p_key,v_hash);
 update public.inventory_balances set qty=qty-v_qty,value=value-v_cost where id=v_bal.id and farm_id=p_farm;
 insert into public.inventory_movements(farm_id,created_by,item_id,location_id,qty_signed,unit_cost,value_signed,source_type,source_id,event_at,journal_id)
 values(p_farm,v_actor,p_item,p_location,-v_qty,v_unit,-v_cost,'feeding',v_event,p_event_at,v_journal);
 insert into public.journal_lines(farm_id,created_by,journal_id,account_id,debit,credit,cycle_id,cycle_pond_id,description)
 values(p_farm,v_actor,v_journal,v_wip,v_cost,0,v_cycle,p_cycle_pond,'Pakan terpakai'),
 (p_farm,v_actor,v_journal,v_inv,0,v_cost,null,null,'Persediaan keluar');
 update public.journal_entries set status='posted',posted_at=now() where id=v_journal and farm_id=p_farm;
 perform private.assert_journal_balance(p_farm,v_journal);
 insert into public.audit_logs(farm_id,created_by,actor_type,actor_id,entity_type,entity_id,action)
 values(p_farm,v_actor,'user',v_actor::text,'feeding_logs',v_event,'posted');
 v_result:=jsonb_build_object('event_id',v_event,'journal_id',v_journal,'status','posted','duplicate',false,'qty_remaining',v_bal.qty-v_qty);
 if v_owner then v_result:=v_result||jsonb_build_object('actual_cost',v_cost); end if;
 return v_result;
end $$;
revoke all on function public.post_feeding(uuid,uuid,uuid,uuid,numeric,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.post_feeding(uuid,uuid,uuid,uuid,numeric,timestamptz,text,text) to authenticated;
commit;
