import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const exec=s=>db.exec(s);
const val=async s=>Object.values((await db.query(s)).rows[0])[0];
const a=crypto.randomUUID(), b=crypto.randomUUID(), site=crypto.randomUUID();
await exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated,service_role;
insert into auth.users values ('${a}'), ('${b}');`);
for(const file of fs.readdirSync('supabase/migrations').sort()){
 await exec(fs.readFileSync('supabase/migrations/'+file,'utf8').replace('create extension if not exists "pgcrypto";',''));
}
await exec('set role service_role');
const create=(u,c='INR')=>val(`select public.create_sitecare_workspace('${u}','test@example.org','Demo','demo-${u}','UTC','test@example.org','${c}',null)`);
const id=await create(a);assert.equal(await create(a),id);
await assert.rejects(create(b,'BAD'),{code:'23514'});
assert.equal(await val('select count(*)::int from agencies'),1);
const other=await create(b);
await exec(`insert into websites(id,agency_id,name,url,normalized_url) values ('${site}','${id}','Demo','https://example.org','https://example.org');
insert into monitoring_checks(agency_id,website_id,status,response_time_ms)
select '${id}','${site}',case when n<=1000 then 'up' else 'down' end,n from generate_series(1,2000) n;`);
await assert.rejects(exec(`insert into monitoring_checks(agency_id,website_id,status) values ('${other}','${site}','up')`),{code:"23503"});
const stats=()=>val(`select sitecare_check_stats('${id}',array['${site}'::uuid],now()-interval '1 day',now()+interval '1 day')`);
await exec(`reset role;set role authenticated;set test.uid='${a}'`);
assert.deepEqual(await stats(),{totalChecks:2000,uptimePercentage:50,avgResponseTimeMs:1001,p95ResponseTimeMs:1900});
await exec(`set test.uid='${b}'`);
assert.equal((await stats()).totalChecks,0);
assert.equal(await val("select has_table_privilege('agency_members','INSERT')"),false);
assert.equal(await val("select has_function_privilege('cleanup_old_monitoring_checks(integer)','execute')"),false);
assert.equal(await val('select id from agencies'),other);
console.log('PASS: migrations, repeat onboarding, rollback, agency isolation, grants, 2000 checks');
assert.equal(await val("select has_function_privilege('compact_checks(integer)','execute')"),false);
await exec(`reset role;
insert into monitoring_checks(agency_id,website_id,status,status_code,response_time_ms,checked_at,error_message,ssl_expires_at)
select '${id}','${site}',case when n%11=0 then 'down' else 'up' end,
case when n%11=0 then 503 else 200 end,case when n%13<>0 then n%727 end,
'2021-01-01'::timestamptz+n*interval '1 minute',case when n%11=0 then 'offline' end,'2021-05-08'
from generate_series(1,12000)n;
create temp table original as select * from monitoring_checks where checked_at<'2022-01-01';`);
const aggregate=async()=>Promise.all([
  ['2020-12-01','2100-01-01'], ['2021-01-01 05:17','2021-01-04 15:39'],
  ['2021-01-01','2021-02-01'], ['2021-01-01 00:13','2021-01-01 00:14']
].map(([start,end])=>val(`select sitecare_check_stats('${id}',array['${site}'::uuid],'${start}','${end}')`)));
const asOwner=()=>exec(`reset role; set role authenticated;set test.uid='${a}'`);
const compact=()=>val('select compact_checks(10000)');
await asOwner();
const baseline=await aggregate();
await exec('reset role;set role service_role');
assert.equal((await compact()).state,'disabled');
await exec('reset role;update internal.storage_policy set enabled=true;set role service_role');await exec('begin');
assert.equal((await compact()).moved,10000);
await exec('rollback');
assert.equal(await val('select count(*)::int from monitoring_checks'),14000);
assert.equal((await compact()).moved,10000);
await asOwner();
assert.deepEqual(await aggregate(),baseline);
await exec('reset role;set role service_role');
assert.equal((await compact()).moved,2000);
assert.equal((await compact()).moved,0);
await asOwner();
assert.deepEqual(await aggregate(),baseline);
await exec(`set test.uid='${b}'`);
assert.equal((await aggregate())[0].totalChecks,0);
assert.equal(await val('select count(*)::int from internal.check_archive'),0);
await exec(`reset role;
create temp table restored as select s.id,agency_id,website_id,case when ok then 'up' else 'down' end status,
code status_code,ms response_time_ms,expiry ssl_expires_at,err error_message,ts checked_at
from internal.check_archive cross join lateral unnest(ids,times,successes,codes,latencies,expiries,errors) s(id,ts,ok,code,ms,expiry,err);`);
assert.equal(await val('select count(*)::int from (table original except all table restored) x'),0);
assert.equal(await val('select count(*)::int from (table restored except all table original) x'),0);
const payload=await val('select sum(pg_column_size(o))::int from original o');
const packed=await val('select sum(pg_column_size(o))::int from internal.check_archive o');
await exec(`create unique index raw_id on original(id);
 create index raw_site on original(website_id,checked_at desc);
 create index raw_agency on original(agency_id,checked_at desc);`);
const rawBytes=await val("select pg_total_relation_size('original')::int");
const archiveBytes=await val("select pg_total_relation_size('internal.check_archive')::int");
console.log({payload,packed,rawBytes,archiveBytes});
assert.ok(rawBytes>archiveBytes);
await exec("update monitoring_checks set checked_at='2021-02-01'::timestamptz+response_time_ms*interval '1 second'");
assert.equal((await compact()).moved,1970);
assert.equal(await val('select count(*)::int from monitoring_checks'),30);
console.log('PASS: disabled mode, rollback, mixed reports, partial days, tenant separation, all fields, last 30');
await exec('update internal.storage_policy set enabled=false');
await exec(fs.readFileSync('supabase/operations/storage_status.sql','utf8'));
for(let i=0;i<3;i++) await exec(fs.readFileSync('supabase/operations/restore_check_batch.sql','utf8'));
assert.equal(await val('select count(*)::int from monitoring_checks'),14000);
assert.equal(await val('select count(*)::int from internal.check_archive'),0);
assert.equal(await val('select count(*)::int from (table original except all table monitoring_checks) x'),0);
console.log('PASS: restore batches, complete recovery');
await db.close();
