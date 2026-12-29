function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-white/[0.055] ${className}`} />
}

function SkeletonLoader() {
  return (
    <div className="space-y-5" aria-label="Loading market data" aria-busy="true">
      <div className="grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="rounded-xl border border-line bg-panel p-5 sm:p-6">
            <SkeletonBlock className="h-3 w-28" />
            <SkeletonBlock className="mt-6 h-8 w-40" />
            <SkeletonBlock className="mt-4 h-2.5 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.8fr)]">
        <div className="rounded-xl border border-line bg-panel p-5 sm:p-6">
          <SkeletonBlock className="h-3 w-36" />
          <SkeletonBlock className="mt-3 h-5 w-52" />
          <SkeletonBlock className="mt-8 h-[220px] w-full sm:h-[280px]" />
        </div>
        <div className="rounded-xl border border-line bg-panel p-5 sm:p-6">
          <SkeletonBlock className="h-3 w-32" />
          <SkeletonBlock className="mt-6 h-10 w-24" />
          <SkeletonBlock className="mt-5 h-1 w-full" />
          <SkeletonBlock className="mt-8 h-3 w-full" />
          <SkeletonBlock className="mt-4 h-3 w-4/5" />
          <SkeletonBlock className="mt-4 h-3 w-3/4" />
        </div>
      </div>
      <div className="rounded-xl border border-line bg-panel p-5 sm:p-6">
        <SkeletonBlock className="h-3 w-28" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="mt-5 border-t border-line pt-5">
            <SkeletonBlock className="h-4 w-4/5" />
            <SkeletonBlock className="mt-3 h-3 w-2/5" />
          </div>
        ))}
      </div>
    </div>
  )
}

export default SkeletonLoader
