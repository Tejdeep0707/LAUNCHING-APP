// Preview deployments never dispatch production jobs. Preserve the schedules
// for production and when the deployment environment is unspecified.
export const config = {
  crons: process.env.VERCEL_ENV === 'preview' ? [] : [
    { path: '/api/worker/run', schedule: '* * * * *' },
    { path: '/api/worker/storage', schedule: '*/5 * * * *' },
    { path: '/api/worker/reports', schedule: '*/5 * * * *' },
  ],
};
