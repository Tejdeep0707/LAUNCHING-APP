import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { once } from 'node:events';

const port = 43817;
const secret = randomUUID();
const health = randomUUID();
const child = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)],
  {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      CRON_SECRET: secret,
      HEALTH_CHECK_SECRET: health,
      WORKER_CRON_SECRET: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      RESEND_API_KEY: '',
    },
    stdio: 'ignore',
  },
);
const get = (path, headers = {}) =>
  fetch('http://127.0.0.1:' + port + '/api/' + path, {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(3000),
  });
try {
  let live;
  for (let i = 0; i < 50; i++) {
    await wait(200);
    assert.equal(child.exitCode, null, 'Local server stopped');
    try {
      live = await get('health/live');
      break;
    } catch {
      /* still starting */
    }
  }
  assert.equal(live?.status, 200);
  assert.deepEqual(await live.json(), { ok: true });
  assert.match(live.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(live.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(live.headers.has('x-powered-by'), false);
  for (const path of ['health/ready', 'worker/run', 'worker/storage', 'worker/reports']) {
    const result = await get(path);
    assert.equal(result.status, 401, path);
    assert.deepEqual(await result.json(), { ok: false });
  }
  assert.equal((await get('health/ready', { Authorization: 'Bearer ' + secret })).status, 401);
  const ready = await get('health/ready', { Authorization: 'Bearer ' + health });
  assert.equal(ready.status, 503);
  assert.deepEqual(await ready.json(), { ok: false, reason: 'configuration' });
  console.log('PASS production HTTP smoke checks');
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, 'exit');
    child.kill();
    await stopped;
  }
}
