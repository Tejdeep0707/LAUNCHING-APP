import { runDueWebsiteChecks } from './run-checks';

async function main() {
  const started = Date.now();
  const summary = await runDueWebsiteChecks();
  console.log(
    JSON.stringify({
      event: 'worker_run_completed',
      durationMs: Date.now() - started,
      ...summary,
    })
  );
  if (summary.errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch(() => {
  console.error('Worker execution failed.');
  process.exit(1);
});
