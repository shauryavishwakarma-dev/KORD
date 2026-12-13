export function AppBootSkeleton() {
  return (
    <div className="h-screen w-screen bg-[#050507] flex overflow-hidden">
      {/* Rail Skeleton */}
      <div className="w-16 h-full bg-[#0c0c0f] border-r border-white/[0.08] flex flex-col items-center py-4 gap-3">
        <div className="h-11 w-11 rounded-xl skeleton-shimmer" />
        <div className="h-11 w-11 rounded-full skeleton-shimmer" />
        <div className="w-7 h-px bg-white/[0.06] my-1" />
        <div className="h-11 w-11 rounded-full skeleton-shimmer" />
        <div className="h-11 w-11 rounded-full skeleton-shimmer" />
      </div>

      {/* Sidebar Skeleton */}
      <div className="w-[260px] h-full bg-[#0c0c0f] border-r border-white/[0.08] p-4 space-y-4">
        <div className="h-6 w-28 rounded-lg skeleton-shimmer" />
        <div className="h-8 w-full rounded-xl skeleton-shimmer" />
        <div className="space-y-2.5 pt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-full skeleton-shimmer shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-24 rounded skeleton-shimmer" />
                <div className="h-2.5 w-32 rounded skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Canvas Skeleton */}
      <div className="flex-1 h-full bg-[#050507] obsidian-spotlight flex items-center justify-center">
        <div className="h-12 w-12 rounded-2xl skeleton-shimmer" />
      </div>
    </div>
  )
}

export function MessageListSkeleton() {
  const items = [
    { own: false, w: 'w-56' },
    { own: false, w: 'w-40' },
    { own: true, w: 'w-64' },
    { own: false, w: 'w-48' },
    { own: true, w: 'w-52' },
    { own: true, w: 'w-36' },
  ]

  return (
    <div className="space-y-3 py-2">
      {items.map((item, idx) => (
        <div
          key={idx}
          className={`flex w-full ${item.own ? 'justify-end' : 'justify-start'}`}
        >
          <div className={`h-11 ${item.w} rounded-2xl skeleton-shimmer`} />
        </div>
      ))}
    </div>
  )
}
