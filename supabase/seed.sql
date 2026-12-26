-- DEMO ONLY: disposable database. No user credentials or membership created.
-- For integration, register local test users with Supabase Auth then attach membership explicitly.
begin;
insert into public.farms(id,name) values('10000000-0000-4000-8000-000000000001','DEMO Cakra Farm') on conflict do nothing;
insert into public.master_units(id,farm_id,code,dimension,base_factor)
values('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','kg','mass',1) on conflict do nothing;
insert into public.master_items(id,farm_id,sku,kind,name,base_unit_id,pack_factor,protein_pct,reference_price)
values('10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','DEMO-SNA2','feed','DEMO SNA-2','10000000-0000-4000-8000-000000000002',30,32,420500) on conflict do nothing;
insert into public.inventory_locations(id,farm_id,code,name)
values('10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','DEMO-WH','Gudang demo') on conflict do nothing;
insert into public.master_fish_types(id,farm_id,code,species,default_weight_g)
values('10000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','DEMO-LELE','Lele',3) on conflict do nothing;
insert into public.ponds(id,farm_id,code,name,shape,diameter_m,water_depth_m,status)
values('10000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','DEMO-K1','Kolam demo','round',3,0.8,'active') on conflict do nothing;
insert into public.cultivation_cycles(id,farm_id,code,fish_type_id,status,target_abw_g,target_sr,target_fcr)
values('10000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000001','DEMO-C1','10000000-0000-4000-8000-000000000005','active',125,95,1.2) on conflict do nothing;
insert into public.cycle_ponds(id,farm_id,cycle_id,pond_id,start_at)
values('10000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000006','2026-01-01T00:00:00Z') on conflict do nothing;
insert into public.chart_of_accounts(farm_id,code,name,kind)
select '10000000-0000-4000-8000-000000000001'::uuid,v.code,v.name,v.kind from (values
('1100','Kas','asset'),('1200','Persediaan bahan','asset'),('1300','WIP ikan hidup','asset'),
('1400','Hasil panen','asset'),('1500','Aset tetap','asset'),('1590','Akumulasi penyusutan','asset'),
('2100','Utang usaha','liability'),('3100','Modal','equity'),('4100','Penjualan','revenue'),
('5100','HPP','expense'),('6100','Operasional','expense')) v(code,name,kind) on conflict do nothing;
insert into public.accounting_periods(farm_id,start_date,end_date)
values('10000000-0000-4000-8000-000000000001','2026-01-01','2026-12-31') on conflict do nothing;
-- Opening inventory is posted with corresponding opening equity and movement, not an orphan balance.
do $$
declare f uuid:='10000000-0000-4000-8000-000000000001'; j uuid:='10000000-0000-4000-8000-000000000009'; inv uuid; eq uuid;
begin
 if exists(select 1 from public.journal_entries where id=j) then return; end if;
 select id into inv from public.chart_of_accounts where farm_id=f and code='1200';
 select id into eq from public.chart_of_accounts where farm_id=f and code='3100';
 insert into public.journal_entries(id,farm_id,code,source_type,source_id,event_at,status,idempotency_key)
 values(j,f,'DEMO-OPEN','opening',j,'2026-01-01T00:00:00Z','draft','demo-open');
 insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit) values(f,j,inv,4205000,0),(f,j,eq,0,4205000);
 insert into public.inventory_balances(farm_id,item_id,location_id,qty,value)
 values(f,'10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004',300,4205000);
 insert into public.inventory_movements(farm_id,item_id,location_id,qty_signed,unit_cost,value_signed,source_type,source_id,event_at,journal_id)
 values(f,'10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004',300,14016.666667,4205000,'opening',j,'2026-01-01T00:00:00Z',j);
 update public.journal_entries set status='posted',posted_at=now() where id=j;
end $$;
commit;
