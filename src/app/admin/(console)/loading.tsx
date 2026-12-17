export default function Loading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="space-y-2">
        <div className="h-8 w-48 rounded-lg bg-bg-subtle" />
        <div className="h-4 w-72 rounded bg-bg-subtle" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-card border border-line bg-card" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-64 rounded-card border border-line bg-card" />
        <div className="h-64 rounded-card border border-line bg-card" />
      </div>
    </div>
  );
}
