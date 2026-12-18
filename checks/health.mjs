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
for(const role of ['authenticated','anon']){
 await exec('reset role;set role '+role);
 await assert.rejects(exec('select * from worker_heartbeats'),{code:'42501'});
 await assert.rejects(exec("insert into worker_heartbeats(job) values('run')"),{code:'42501'});
}
await exec("reset role;set role service_role;insert into worker_heartbeats(job) values('run'),('storage'),('reports');insert into worker_heartbeats(job) values('run') on conflict(job) do update set last_success=now()");
assert.equal(await val("select count(*)::int from worker_heartbeats"),3);
await assert.rejects(exec("insert into worker_heartbeats(job) values('unknown')"),{code:'23514'});
await db.close();
console.log('PASS private worker health, bounded rows, grants and upsert');
