export default function Loading() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="space-y-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center justify-between">
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
            <div className="h-6 w-10 animate-pulse rounded-full bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
