import assert from 'node:assert/strict';
import test from 'node:test';

for (const mode of ['daily', 'external', 'frequent']) {
  for (const stage of ['preview', 'production']) {
    test(stage + ' ' + mode, async (t) => {
      const saved = { ...process.env };
      t.after(() => {
        process.env = saved;
      });
      process.env.VERCEL_ENV = stage;
      if (mode === 'daily') delete process.env.SITECARE_SCHEDULER;
      else process.env.SITECARE_SCHEDULER = mode;
      const { config } = await import('../vercel.mjs?' + stage + mode);
      if (stage === 'preview' || mode === 'external') return assert.deepEqual(config.crons, []);
      assert.deepEqual(
        config.crons.map((job) => job.path),
        ['/api/worker/run', '/api/worker/storage', '/api/worker/reports'],
      );
      assert.deepEqual(
        config.crons.map((job) => job.schedule),
        mode === 'daily'
          ? ['0 0 * * *', '0 2 * * *', '0 4 * * *']
          : ['* * * * *', '*/5 * * * *', '*/5 * * * *'],
      );
    });
  }
}
