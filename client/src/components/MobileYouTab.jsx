import { Settings, Check, Download } from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'

const isNativeOrPwa =
  typeof window !== 'undefined' &&
  (isTauri() || window.matchMedia?.('(display-mode: standalone)')?.matches)

const PRESENCE_OPTIONS = [
  { id: 'online', label: 'Online', color: '#23A55A' },
  { id: 'idle', label: 'Idle', color: '#F0B232' },
  { id: 'dnd', label: 'Do Not Disturb', color: '#F23F43' },
  { id: 'invisible', label: 'Invisible', color: '#80848E' },
]

export default function MobileYouTab({
  profile,
  onChangePresence,
  onOpenSettings,
  onOpenDownloadModal,
}) {
  const currentPresence = profile?.presence_status || 'online'
  const currentOption =
    PRESENCE_OPTIONS.find((p) => p.id === currentPresence) || PRESENCE_OPTIONS[0]

  return (
    <div className="md:hidden flex-1 flex flex-col bg-[#2B2D31] overflow-y-auto">
      {/* Banner + Top Settings Gear */}
      <div
        className="h-28 relative shrink-0"
        style={{ backgroundColor: profile?.banner_color || '#5865F2' }}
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
          <div className="h-20 w-20 rounded-full bg-[#1E1F22] border-[5px] border-[#2B2D31] text-[#F2F3F5] text-xl font-bold uppercase flex items-center justify-center overflow-hidden">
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
            className="absolute bottom-1 right-1 h-4.5 w-4.5 rounded-full ring-[3px] ring-[#2B2D31]"
            style={{ backgroundColor: currentOption.color }}
          />
        </div>

        <div className="p-3.5 rounded-[8px] bg-[#1E1F22] space-y-1.5">
          <h2 className="text-lg font-bold text-[#F2F3F5]">
            {profile?.username || 'User'}
          </h2>
          {profile?.status_text && (
            <p className="text-xs text-[#DBDEE1]">
              {profile.status_emoji ? `${profile.status_emoji} ` : ''}
              {profile.status_text}
            </p>
          )}
          {profile?.bio && (
            <p className="text-xs text-[#949BA4] pt-1 leading-relaxed">{profile.bio}</p>
          )}
        </div>

        {/* Presence Status Picker */}
        <div className="p-3 rounded-[8px] bg-[#1E1F22] space-y-1">
          <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#949BA4]">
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
                    ? 'bg-[#313338] text-[#F2F3F5] font-medium'
                    : 'text-[#B5BAC1] hover:bg-[#2B2D31]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: opt.color }}
                  />
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="h-4 w-4 text-[#5865F2]" />}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 rounded-[4px] bg-[#5865F2] hover:bg-[#4752C4] text-white text-sm font-medium flex items-center justify-center gap-2"
        >
          <Settings className="h-4 w-4" />
          <span>Edit Profile &amp; App Settings</span>
        </button>

        {!isNativeOrPwa && (
          <button
            type="button"
            onClick={onOpenDownloadModal}
            className="w-full py-2.5 rounded-[4px] bg-[#1E1F22] hover:bg-[#313338] border border-white/[0.06] text-[#23A55A] text-sm font-medium flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            <span>Download Kord Apps</span>
          </button>
        )}
      </div>
    </div>
  )
}
