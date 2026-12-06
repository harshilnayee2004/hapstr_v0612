/**
 * Neutral page skeleton shown while a lazy page chunk loads. It fades in only
 * after 300 ms (see .hs-skeleton-delay) so fast loads never flash.
 */
export default function PageSkeleton() {
  return (
    <div className="hs-skeleton-delay mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 md:px-8 md:py-7" aria-busy="true" aria-label="Loading">
      <div className="hs-skeleton h-3 w-24 rounded-md" />
      <div className="hs-skeleton mt-3 h-7 w-64 max-w-full rounded-md" />
      <div className="hs-skeleton mt-2 h-4 w-80 max-w-full rounded-md" />
      <div className="hs-skeleton mt-6 h-[168px] w-full rounded-2xl" />
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="hs-skeleton h-24 rounded-xl" />
        ))}
      </div>
      <div className="hs-skeleton mt-4 h-[220px] w-full rounded-xl" />
    </div>
  );
}

/** Full shell placeholder while auth resolves, so the app frame never blinks blank. */
export function WorkspaceBootSkeleton() {
  return (
    <div className="realtor-shell flex h-[100dvh] overflow-hidden bg-[var(--hs-bg)]" aria-busy="true" aria-label="Loading">
      <div className="hidden w-64 shrink-0 border-r border-[var(--hs-border)] bg-white lg:block">
        <div className="h-14 border-b border-[var(--hs-divider)] px-4 py-4">
          <div className="hs-skeleton h-6 w-28 rounded-md" />
        </div>
        <div className="space-y-2 px-3 py-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="hs-skeleton h-11 rounded-xl" />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="h-[52px] border-b border-[var(--hs-divider)] bg-white lg:hidden" />
        <div className="flex-1 overflow-hidden">
          <PageSkeleton />
        </div>
        <div className="h-16 border-t border-[var(--hs-divider)] bg-white lg:hidden" />
      </div>
    </div>
  );
}
