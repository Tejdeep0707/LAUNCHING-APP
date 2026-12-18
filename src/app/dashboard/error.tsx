'use client';

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center" role="alert">
      <h1 className="text-xl font-bold">We couldn’t load this page</h1>
      <p className="my-4 text-sm text-slate-600">Check your connection and try again.</p>
      <button className="cta" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
