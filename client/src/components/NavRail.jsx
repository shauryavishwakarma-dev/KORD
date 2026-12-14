import { Download, Phone, Plus, Sparkles } from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'

const isNativeOrPwa =
  typeof window !== 'undefined' &&
  (isTauri() || window.matchMedia?.('(display-mode: standalone)')?.matches)

export default function NavRail({
  communities,
  activeView, // 'home' | 'calls' | communityId
  onSelectHome,
  onSelectCalls,
  onSelectCommunity,
  onOpenCommunityModal,
  onOpenDownloadModal,
  onOpenQuestsModal,
  claimableQuestsCount = 0,
  onServerContextMenu,
  homeBadgeCount,
}) {
  return (
    <nav className="w-[64px] md:w-[72px] shrink-0 h-full bg-[var(--bg-base)] flex flex-col items-center py-3 justify-between relative z-20 select-none">
      {/* Top: Home + Servers */}
      <div className="flex flex-col items-center gap-2 w-full overflow-y-auto px-2 pb-2">
        {/* Home / DMs */}
        <div className="relative w-full flex justify-center group">
          {activeView === 'home' && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-10 bg-white rounded-r-full transition-all duration-150" />
          )}
          <button
            type="button"
            onClick={onSelectHome}
            title="Direct Messages"
            aria-label="Direct Messages"
            className={`relative h-12 w-12 overflow-hidden flex items-center justify-center transition-all duration-150 ${
              activeView === 'home'
                ? 'rounded-[16px] bg-[var(--accent)]'
                : 'rounded-[24px] hover:rounded-[16px] bg-[var(--bg-canvas)] hover:bg-[var(--accent)]'
            }`}
          >
            <img
              src="/logo.png"
              alt="Kord Home"
              className="h-full w-full object-cover"
              draggable={false}
            />
            {homeBadgeCount > 0 && (
              <span className="absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger)] text-white border-[3px] border-[var(--bg-base)] text-[10px] font-bold tabular-nums flex items-center justify-center">
                {homeBadgeCount}
              </span>
            )}
          </button>
        </div>

        <div className="w-8 h-[2px] rounded-full bg-white/[0.06] my-0.5 shrink-0" />

        {/* Joined Servers */}
        {communities.map((comm) => {
          const isActive = activeView === comm.id
          const initials = comm.name
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase()

          return (
            <div key={comm.id} className="relative w-full flex justify-center shrink-0 group">
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-10 bg-white rounded-r-full transition-all duration-150" />
              )}
              <button
                type="button"
                onClick={() => onSelectCommunity(comm)}
                onContextMenu={(e) => onServerContextMenu?.(e, comm)}
                title={comm.name}
                aria-label={comm.name}
                className={`h-12 w-12 overflow-hidden flex items-center justify-center text-sm font-semibold tracking-tight transition-all duration-150 ${
                  isActive
                    ? 'rounded-[16px] bg-[var(--accent)] text-white'
                    : 'rounded-[24px] hover:rounded-[16px] bg-[var(--bg-canvas)] text-[var(--text-normal)] hover:bg-[var(--accent)] hover:text-white'
                }`}
              >
                {comm.icon ? (
                  <img
                    src={comm.icon}
                    alt={comm.name}
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                ) : (
                  initials || 'S'
                )}
              </button>

              {/* Discord Dark Hover Tooltip */}
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-100 fixed left-[78px] px-3 py-1.5 rounded-[4px] bg-[#111214] text-xs font-semibold text-[var(--text-bright)] whitespace-nowrap shadow-xl z-50">
                {comm.name}
              </div>
            </div>
          )
        })}

        {/* Add / Join Server */}
        <button
          type="button"
          onClick={onOpenCommunityModal}
          title="Add a Server"
          aria-label="Add a Server"
          className="h-12 w-12 rounded-[24px] hover:rounded-[16px] bg-[var(--bg-canvas)] text-[var(--success)] hover:text-white hover:bg-[var(--success)] flex items-center justify-center transition-all duration-150 shrink-0"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom: Quests, Download Apps (web only) + Call History Shortcut */}
      <div className="hidden md:flex flex-col items-center gap-2 pt-2 border-t border-white/[0.06] w-full px-2">
        <button
          type="button"
          onClick={onOpenQuestsModal}
          title="Quests & Cosmetic Shop"
          aria-label="Quests and Cosmetic Shop"
          className="relative h-12 w-12 rounded-[24px] hover:rounded-[16px] bg-[var(--bg-canvas)] text-[var(--warning)] hover:bg-[var(--accent)] hover:text-white flex items-center justify-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
        >
          <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          {claimableQuestsCount > 0 && (
            <span className="absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--success)] text-white border-[3px] border-[var(--bg-base)] text-[10px] font-bold tabular-nums flex items-center justify-center">
              {claimableQuestsCount}
            </span>
          )}
        </button>
        {!isNativeOrPwa && (
          <button
            type="button"
            onClick={onOpenDownloadModal}
            title="Download Kord Apps"
            aria-label="Download Kord Apps"
            className="h-12 w-12 rounded-[24px] hover:rounded-[16px] bg-[var(--bg-canvas)] text-[var(--success)] hover:bg-[var(--success)] hover:text-white flex items-center justify-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
          >
            <Download className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        )}
        <div className="relative w-full flex justify-center">
          {activeView === 'calls' && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-10 bg-white rounded-r-full transition-all duration-150" />
          )}
          <button
            type="button"
            onClick={onSelectCalls}
            title="Call History"
            aria-label="Call History"
            className={`h-12 w-12 flex items-center justify-center transition-all duration-150 ${
              activeView === 'calls'
                ? 'rounded-[16px] bg-[var(--accent)] text-white'
                : 'rounded-[24px] hover:rounded-[16px] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:bg-[var(--accent)] hover:text-white'
            }`}
          >
            <Phone className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>
    </nav>
  )
}
