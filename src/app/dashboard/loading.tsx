export default function Loading() {
  return (
    <div role="status" className="space-y-6 motion-safe:animate-pulse">
      <p className="text-sm font-semibold text-slate-600">Loading workspace…</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-slate-200" />
    </div>
  );
}
