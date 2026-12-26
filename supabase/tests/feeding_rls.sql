\set ON_ERROR_STOP on
begin;
select set_config('kit.owner', :'owner_id', true);
select set_config('kit.operator', :'operator_id', true);
select set_config('kit.outsider', :'outsider_id', true);
insert into public.farm_members(farm_id,user_id,role)
values ('10000000-0000-4000-8000-000000000001',current_setting('kit.owner')::uuid,'owner'),
('10000000-0000-4000-8000-000000000001',current_setting('kit.operator')::uuid,'operator');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('kit.operator'),true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('kit.operator'),'role','authenticated')::text,true);
do $$
declare f uuid:='10000000-0000-4000-8000-000000000001'; cp uuid:='10000000-0000-4000-8000-000000000008'; it uuid:='10000000-0000-4000-8000-000000000003'; loc uuid:='10000000-0000-4000-8000-000000000004'; r jsonb; r2 jsonb;
begin
 if (select count(*) from public.ponds where farm_id=f)<>1 then raise exception 'operator pond read failed'; end if;
 if exists(select 1 from public.journal_lines where farm_id=f) then raise exception 'operator finance leak'; end if;
 if exists(select 1 from public.master_items where farm_id=f) then raise exception 'operator price leak'; end if;
 if (select count(*) from public.list_feed_catalog(f))<>1 then raise exception 'catalog denied'; end if;
 r:=public.post_feeding(f,cp,it,loc,15,'2026-01-02T06:30:00Z','test-feed-001','normal');
 if r ? 'actual_cost' or (r->>'qty_remaining')::numeric<>285 then raise exception 'posting operator redaction or balance failed'; end if;
 r2:=public.post_feeding(f,cp,it,loc,15,'2026-01-02T06:30:00Z','test-feed-001','normal');
 if r2->>'event_id'<>r->>'event_id' or not (r2->>'duplicate')::boolean then raise exception 'idempotency failed'; end if;
 begin
  perform public.post_feeding(f,cp,it,loc,16,'2026-01-02T06:30:00Z','test-feed-001','normal');
  raise exception 'expected conflict not raised';
 exception when others then
  if sqlerrm<>'IDEMPOTENCY_CONFLICT' then raise; end if;
 end;
 begin
  perform public.post_feeding(f,cp,it,loc,999,'2026-01-02T06:30:00Z','test-feed-002','normal');
  raise exception 'expected stock rejection not raised';
 exception when others then
  if sqlerrm<>'INSUFFICIENT_STOCK' then raise; end if;
 end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('kit.owner'),true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('kit.owner'),'role','authenticated')::text,true);
do $$
declare f uuid:='10000000-0000-4000-8000-000000000001';
begin
 if (select count(*) from public.feeding_logs where farm_id=f and idempotency_key='test-feed-001' and cost_total=210250)<>1 then raise exception 'cost wrong'; end if;
 if (select count(*) from public.inventory_balances where farm_id=f and qty=285 and value=3994750)<>1 then raise exception 'MWA wrong'; end if;
 if exists(select j.id from public.journal_entries j left join public.journal_lines l on l.farm_id=j.farm_id and l.journal_id=j.id where j.farm_id=f and j.status='posted' group by j.id having sum(l.debit)<>sum(l.credit) or count(l.id)<2) then raise exception 'unbalanced'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('kit.outsider'),true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('kit.outsider'),'role','authenticated')::text,true);
do $$ begin
 if exists(select 1 from public.ponds where farm_id='10000000-0000-4000-8000-000000000001') then raise exception 'tenant leak'; end if;
 begin
  perform public.list_feed_catalog('10000000-0000-4000-8000-000000000001');
  raise exception 'expected denial';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set constraints all immediate;
rollback;
