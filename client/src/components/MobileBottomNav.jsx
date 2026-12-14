import { Hash, MessageCircle, Phone } from 'lucide-react'

export default function MobileBottomNav({
  activeTab, // 'servers' | 'messages' | 'calls' | 'you'
  onSelectTab,
  profile,
  unreadDmCount = 0,
}) {
  const tabs = [
    { id: 'servers', label: 'Home', icon: Hash },
    { id: 'messages', label: 'Messages', icon: MessageCircle, badge: unreadDmCount },
    { id: 'calls', label: 'Calls', icon: Phone },
  ]

  return (
    <nav className="md:hidden shrink-0 bg-[var(--bg-base)] border-t border-[var(--bg-surface)] px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around z-30">
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              isActive ? 'text-[var(--text-bright)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <div className="relative">
              <Icon className="h-5 w-5" />
              {tab.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold tabular-nums flex items-center justify-center border-2 border-[var(--bg-base)]">
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </div>
            <span className="text-[10px] font-medium">{tab.label}</span>
          </button>
        )
      })}

      {/* You (Profile) Tab */}
      <button
        type="button"
        onClick={() => onSelectTab('you')}
        className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
          activeTab === 'you' ? 'text-[var(--text-bright)]' : 'text-[var(--text-muted)]'
        }`}
      >
        <div
          className={`h-5 w-5 rounded-full overflow-hidden flex items-center justify-center text-[9px] font-bold uppercase ${
            activeTab === 'you' ? 'ring-2 ring-[var(--text-bright)]' : ''
          } bg-[var(--bg-elevated)]`}
        >
          {profile?.avatar ? (
            <img
              src={profile.avatar}
              alt={profile.username}
              className="h-full w-full object-cover"
            />
          ) : (
            profile?.username?.slice(0, 2) || '?'
          )}
        </div>
        <span className="text-[10px] font-medium">You</span>
      </button>
    </nav>
  )
}
