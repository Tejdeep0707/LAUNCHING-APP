// Daily fallback fits Hobby. See OPERATIONS.md before enabling live monitoring.
const mode = process.env.SITECARE_SCHEDULER || 'daily';
if (!['daily', 'external', 'frequent'].includes(mode)) {
  throw new Error('Unsupported SiteCare scheduler mode');
}
const frequent = mode === 'frequent';
export const config = {
  crons:
    process.env.VERCEL_ENV === 'preview' || mode === 'external'
      ? []
      : [
          { path: '/api/worker/run', schedule: frequent ? '* * * * *' : '0 0 * * *' },
          { path: '/api/worker/storage', schedule: frequent ? '*/5 * * * *' : '0 2 * * *' },
          { path: '/api/worker/reports', schedule: frequent ? '*/5 * * * *' : '0 4 * * *' },
        ],
};
