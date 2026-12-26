"""Static structure/contract checks, not SQL parsing or runtime DB tests."""
from pathlib import Path
import json, re, copy
from jsonschema import Draft202012Validator, FormatChecker
import yaml
root=Path(__file__).resolve().parents[1]
schema=json.loads((root/'contracts/telemetry.schema.json').read_text())
Draft202012Validator.check_schema(schema)
v=Draft202012Validator(schema,format_checker=FormatChecker())
example=json.loads((root/'contracts/examples/telemetry.json').read_text())
v.validate(example)
for case in ['disconnected','invalid_ph','tds_negative','error_value']:
    b=copy.deepcopy(example)
    rd=b['readings'][0]
    if case=='disconnected':rd['temperature']['value']=-127
    if case=='invalid_ph':rd['ph']['value']=15
    if case=='tds_negative':rd['tds']={'value':-1,'status':'valid','sensor_id':rd['tds']['sensor_id']}
    if case=='error_value':rd['tds']['value']=10
    assert not v.is_valid(b),case
print('Telemetry: example accepted; four invalid cases rejected')
api=yaml.safe_load((root/'contracts/openapi.yaml').read_text())
assert api['openapi']=='3.1.0'
for path,ops in api['paths'].items():
 for method,op in ops.items():
    assert 'responses' in op and 'security' in op,(path,method)
    for param in re.findall(r'\{([^}]+)\}',path):
     assert any(x.get('name')==param or x.get('$ref')=='#/components/parameters/PondId' and param=='id' for x in op.get('parameters',[])),(path,method,param)
feed=json.loads((root/'contracts/examples/feeding.json').read_text())
Draft202012Validator(api['paths']['/feeding']['post']['requestBody']['content']['application/json']['schema'],format_checker=FormatChecker()).validate(feed)
print('OpenAPI YAML parsed:',len(api['paths']),'paths; feeding example accepted')
migrations=sorted((root/'supabase/migrations').glob('*.sql'))
schema_sql=migrations[0].read_text().lower()
rls_sql=migrations[1].read_text().lower()
tables=set(re.findall(r'create table public\.(\w+)',schema_sql))
assert len(tables)==56
for t in tables:
 assert f'alter table public.{t} enable row level security' in schema_sql,t
 assert t in rls_sql,t
refs=set(re.findall(r'references public\.(\w+)',schema_sql))
assert refs<=tables,refs-tables
assert not re.search(r'grant\s+(?:all|insert|update|delete)\s+on\s+public\.',rls_sql)
assert 'grant select on public.devices' not in rls_sql
for f in migrations:
 assert f.read_text().count('$$')%2==0,f
print('SQL STATIC checks: 56 tables, FK target names resolved, all RLS enabled; no broad client write grants, device table withheld.')
print('NOT EXECUTED: PostgreSQL syntax/runtime, RLS behavior, RPC concurrency, actual Supabase, firmware, UAT.')
