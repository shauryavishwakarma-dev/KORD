import { Settings, Check, Download, Award } from 'lucide-react'
import { brand, features } from '../config/brand'
import { isTauri } from '@tauri-apps/api/core'
import { getBannerStyle, getFrameMeta } from '../lib/cosmetics'

const isNativeOrPwa =
  typeof window !== 'undefined' &&
  (isTauri() || window.matchMedia?.('(display-mode: standalone)')?.matches)

const PRESENCE_OPTIONS = [
  { id: 'online', label: 'Online', color: 'var(--success)' },
  { id: 'idle', label: 'Idle', color: 'var(--warning)' },
  { id: 'dnd', label: 'Do Not Disturb', color: 'var(--danger)' },
  { id: 'invisible', label: 'Invisible', color: 'var(--text-muted)' },
]

export default function MobileYouTab({
  profile,
  onChangePresence,
  onOpenSettings,
  onOpenQuests,
  onOpenDownloadModal,
}) {
  const currentPresence = profile?.presence_status || 'online'
  const currentOption =
    PRESENCE_OPTIONS.find((p) => p.id === currentPresence) || PRESENCE_OPTIONS[0]

  return (
    <div className="md:hidden flex-1 flex flex-col bg-[var(--bg-surface)] overflow-y-auto">
      {/* Banner + Top Settings Gear */}
      <div
        className="h-28 relative shrink-0"
        style={getBannerStyle(profile?.equipped_banner, profile?.banner_color || 'var(--accent)')}
      >
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="User Settings"
          className="absolute top-3 right-3 h-9 w-9 rounded-full bg-black/50 text-white flex items-center justify-center"
        >
          <Settings className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Avatar + Identity Card */}
      <div className="px-4 pb-6 space-y-4">
        <div className="relative -mt-10 inline-block">
          <div
            className="h-20 w-20 rounded-full bg-[var(--bg-base)] border-[5px] border-[var(--bg-surface)] text-[var(--text-bright)] text-xl font-bold uppercase flex items-center justify-center overflow-hidden"
            style={getFrameMeta(profile?.equipped_frame)?.ringStyle || undefined}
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
          <span
            className="absolute bottom-1 right-1 h-4.5 w-4.5 rounded-full ring-[3px] ring-[var(--bg-surface)]"
            style={{ backgroundColor: currentOption.color }}
          />
        </div>

        <div className="p-3.5 rounded-[8px] bg-[var(--bg-base)] space-y-1.5">
          <h2 className="text-lg font-bold text-[var(--text-bright)]">
            {profile?.username || 'User'}
          </h2>
          {profile?.status_text && (
            <p className="text-xs text-[var(--text-normal)]">
              {profile.status_emoji ? `${profile.status_emoji} ` : ''}
              {profile.status_text}
            </p>
          )}
          {profile?.bio && (
            <p className="text-xs text-[var(--text-muted)] pt-1 leading-relaxed">{profile.bio}</p>
          )}
        </div>

        {/* Presence Status Picker */}
        <div className="p-3 rounded-[8px] bg-[var(--bg-base)] space-y-1">
          <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Set Status
          </p>
          {PRESENCE_OPTIONS.map((opt) => {
            const active = currentPresence === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePresence?.(opt.id)}
                className={`w-full px-2.5 py-2.5 rounded-[4px] flex items-center justify-between text-sm transition-colors ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-bright)] font-medium'
                    : 'text-[var(--text-normal)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: opt.color }}
                  />
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="h-4 w-4 text-[var(--accent)]" />}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onOpenQuests}
          className="w-full py-2.5 px-3 rounded-[4px] bg-[var(--bg-base)] hover:bg-[var(--bg-elevated)] border border-[var(--warning)]/30 text-[var(--warning)] text-sm font-medium flex items-center justify-between"
        >
          <span className="flex items-center gap-2">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Quests &amp; Cosmetic Shop</span>
          </span>
          <span className="text-xs font-bold tabular-nums">{profile?.orbs ?? 0} Orbs</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium flex items-center justify-center gap-2"
        >
          <Settings className="h-4 w-4" />
          <span>Edit Profile &amp; App Settings</span>
        </button>

        {!isNativeOrPwa && features.enableTauriDownloads && (
          <button
            type="button"
            onClick={onOpenDownloadModal}
            className="w-full py-2.5 rounded-[4px] bg-[var(--bg-base)] hover:bg-[var(--bg-elevated)] border border-white/[0.06] text-[var(--success)] text-sm font-medium flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            <span>Download {brand.name} Apps</span>
          </button>
        )}
      </div>
    </div>
  )
}
