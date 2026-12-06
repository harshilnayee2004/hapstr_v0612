export default function MessageListSkeleton({ rows = 6 }) {
  return (
    <div className="p-2 space-y-2" aria-busy="true" aria-label="Loading conversations">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-3 rounded-xl">
          <div className="w-9 h-9 rounded-full bg-secondary/80 animate-pulse shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="h-3 w-2/3 rounded bg-secondary/80 animate-pulse" />
            <div className="h-2.5 w-1/2 rounded bg-secondary/60 animate-pulse" />
            <div className="h-2.5 w-4/5 rounded bg-secondary/50 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
