export default function Loading() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="space-y-4 rounded-lg border p-6">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-40 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
