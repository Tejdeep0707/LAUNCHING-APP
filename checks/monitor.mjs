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
assert.equal(await val("select has_function_privilege('claim_checks(integer,uuid)','execute')"),false);
await exec('reset role;set role service_role');
const take=()=>val("select claim from claim_checks(1)");
const finish=(token,status)=>val(`select finish_check('${site}','${token}','{"status":"${status}","responseTimeMs":150}')`);
const first=await take();
assert.ok(first);
assert.equal((await db.query('select * from claim_checks(12)')).rows.length,0);
await exec("reset role;update internal.check_queue set lease_until=now()-interval '1 second';set role service_role");
const second=await take();
await assert.rejects(finish(first,'down'),/Expired check/);
assert.equal(await finish(second,'down'),'none');
await assert.rejects(finish(second,'down'),/Expired check/);
const due=()=>exec("reset role;update internal.check_queue set due=now()-interval '2 minutes';set role service_role");
await due();
assert.equal(await val('select overdue_checks()'),1);
assert.equal(await finish(await take(),'down'),'downtime');
assert.equal(await val('select count(*)::int from incidents'),1);
assert.equal(await val('select attempts from claim_notifications(5)'),1);
assert.equal(await val('select count(*)::int from claim_notifications(5)'),0);
for(let n=2;n<=5;n++){
 await exec("update alerts set next_attempt=now()");
 assert.equal(await val('select attempts from claim_notifications(5)'),n);
}
assert.equal(await val('select count(*)::int from alerts where next_attempt is not null'),0);
await due();
assert.equal(await finish(await take(),'up'),'recovery');
assert.equal(await val("select status from incidents"),'resolved');
assert.equal(await val("select count(*)::int from alerts"),2);
await due();
const paused=await take();
await exec('update websites set is_paused=true');
await assert.rejects(finish(paused,'up'),/Expired check/);
assert.equal(await val('select count(*)::int from claim_checks(12)'),0);
await exec(`insert into websites(agency_id,name,url,normalized_url) select '${id}','Demo','https://example.org','https://example.org/'||n from generate_series(1,50)n`);
const ids=new Set();
for(let i=0;i<5;i++){
 const rows=(await db.query("select * from claim_checks(12)")).rows;
 for(const row of rows) ids.add(row.site_id);
}
assert.equal(ids.size,50);
console.log('PASS: grants, leases, expiry, stale results, incidents, retries, pause, 50 distinct claims');
await db.close();
