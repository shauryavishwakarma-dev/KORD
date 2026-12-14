import { useState } from 'react'
import { Check, Gamepad2, Plus, Trash2, Volume2, X } from 'lucide-react'
import { CONNECTION_PLATFORMS } from './ConnectionLogos'
import { NOTIFICATION_SOUNDS, previewNotificationSound } from '../../lib/notifications'
import { ToggleRow } from './SettingsControls'
import { brand } from '../../config/brand'

export default function KeybindsPrivacyTab({
  activeTab,
  draftPrefs,
  setDraftPrefs,
  draftProfile,
  setDraftProfile,
  identities = [],
}) {
  const [customGameInput, setCustomGameInput] = useState('')
  const [connectingPlatform, setConnectingPlatform] = useState(null)
  const [connectHandle, setConnectHandle] = useState('')
  const [connectUrl, setConnectUrl] = useState('')

  if (activeTab === 'privacy') {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Data &amp; Privacy</h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Profile Privacy</p>
          <div className="space-y-2">
            {[
              { id: 'friends_servers', label: 'Friends & Servers', desc: 'Your full profile is visible to friends and any server you join.' },
              { id: 'friends', label: 'Friends Only', desc: 'Your full profile is visible to friends; server members see a limited version.' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraftPrefs((p) => ({ ...p, profilePrivacyScope: opt.id }))}
                className={`w-full p-3 rounded-md border text-left transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  draftPrefs.profilePrivacyScope === opt.id
                    ? 'bg-[var(--bg-row-active)] border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] border-white/[0.06]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--text-bright)]">{opt.label}</p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06]">
          <ToggleRow label="Read receipts" description="Let friends see when you have read their direct messages." checked={draftPrefs.readReceipts} onChange={(v) => setDraftPrefs((p) => ({ ...p, readReceipts: v }))} />
          <ToggleRow label="Typing indicators" description="Broadcast when you are typing in a DM or channel." checked={draftPrefs.typingIndicators} onChange={(v) => setDraftPrefs((p) => ({ ...p, typingIndicators: v }))} />
          <ToggleRow label="Voice end-to-end verification" description="Enable persistent verification codes for WebRTC voice calls." checked={draftPrefs.e2eeVerification} onChange={(v) => setDraftPrefs((p) => ({ ...p, e2eeVerification: v }))} />
        </div>
      </div>
    )
  }

  if (activeTab === 'messaging') {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Messaging Permissions</h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-bright)] mb-1">Sensitive Content Filters</label>
            <select
              value={draftPrefs.contentFilter}
              onChange={(e) => setDraftPrefs((p) => ({ ...p, contentFilter: e.target.value }))}
              className="w-full px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <option value="all">Blur media from everyone</option>
              <option value="non_friends">Blur media from non-friends</option>
              <option value="none">Do not blur</option>
            </select>
          </div>
          <ToggleRow label="Allow direct messages from server members" description="Members of shared communities can message you directly." checked={draftPrefs.allowServerDms} onChange={(v) => setDraftPrefs((p) => ({ ...p, allowServerDms: v }))} />
          <div>
            <label className="block text-sm font-medium text-[var(--text-bright)] mb-1">Allow Friend Requests From</label>
            <select
              value={draftPrefs.friendRequestScope}
              onChange={(e) => setDraftPrefs((p) => ({ ...p, friendRequestScope: e.target.value }))}
              className="w-full px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <option value="everyone">Everyone</option>
              <option value="fof">Friends of Friends</option>
              <option value="server">Server Members Only</option>
            </select>
          </div>
        </div>
      </div>
    )
  }

  if (activeTab === 'notifications') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Notifications</h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06]">
          <ToggleRow
            label="Desktop browser notifications"
            description="Show OS alerts when messages arrive in the background."
            checked={draftPrefs.desktopNotifications}
            onChange={async (v) => {
              if (v && typeof Notification !== 'undefined' && Notification.permission === 'default') {
                await Notification.requestPermission()
              }
              setDraftPrefs((p) => ({ ...p, desktopNotifications: v }))
            }}
          />
          <ToggleRow label="Sound effects" description="Play notification sound when new messages arrive." checked={draftPrefs.soundEffects} onChange={(v) => setDraftPrefs((p) => ({ ...p, soundEffects: v }))} />
          <div className="py-3 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[var(--text-bright)]">Notification sound</p>
              <p className="text-xs text-[var(--text-muted)]">Choose the chime played for incoming messages.</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={draftPrefs.notificationSound || 'discord'}
                onChange={(e) => setDraftPrefs((p) => ({ ...p, notificationSound: e.target.value }))}
                aria-label="Notification sound"
                className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {NOTIFICATION_SOUNDS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => previewNotificationSound(draftPrefs.notificationSound || 'discord')}
                className="px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preview</span>
              </button>
            </div>
          </div>
          <ToggleRow label="Mute direct message alerts" checked={draftPrefs.muteDms} onChange={(v) => setDraftPrefs((p) => ({ ...p, muteDms: v }))} />
          <ToggleRow label="Mentions only" checked={draftPrefs.mentionsOnly} onChange={(v) => setDraftPrefs((p) => ({ ...p, mentionsOnly: v }))} />
        </div>
      </div>
    )
  }

  if (activeTab === 'system') {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">System &amp; Keybinds</h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06]">
          <ToggleRow label={`Minimize ${brand.name} to system tray`} description={`Keep ${brand.name} running in the tray when closing the desktop window.`} checked={draftPrefs.minimizeToTray} onChange={(v) => setDraftPrefs((p) => ({ ...p, minimizeToTray: v }))} />
          <ToggleRow label="Enable hardware acceleration" description="Uses your GPU for smoother animations." checked={draftPrefs.hardwareAcceleration} onChange={(v) => setDraftPrefs((p) => ({ ...p, hardwareAcceleration: v }))} />
          <ToggleRow label="Enable Streamer Mode" description="Automatically masks emails, invite codes, and desktop notifications." checked={draftPrefs.streamerMode} onChange={(v) => setDraftPrefs((p) => ({ ...p, streamerMode: v }))} />
        </div>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Keybinds</p>
          {[
            { key: 'quickSwitcher', label: 'Quick Switcher / Search' },
            { key: 'settings', label: 'Open User Settings' },
            { key: 'toggleMute', label: 'Toggle Microphone Mute' },
            { key: 'toggleDeafen', label: 'Toggle Audio Deafen' },
          ].map((kb) => (
            <div key={kb.key} className="flex items-center justify-between gap-4">
              <span className="text-sm text-[var(--text-bright)]">{kb.label}</span>
              <input
                type="text"
                value={draftPrefs.keybinds?.[kb.key] || ''}
                onChange={(e) =>
                  setDraftPrefs((p) => ({
                    ...p,
                    keybinds: { ...p.keybinds, [kb.key]: e.target.value },
                  }))
                }
                className="w-36 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/10 text-xs font-mono text-center text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (activeTab === 'language') {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Language &amp; Time</h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">Select a Language</label>
            <select
              value={draftPrefs.language}
              onChange={(e) => setDraftPrefs((p) => ({ ...p, language: e.target.value }))}
              className="w-full max-w-sm px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="es-ES">Español</option>
              <option value="fr-FR">Français</option>
              <option value="de-DE">Deutsch</option>
              <option value="ja-JP">日本語</option>
            </select>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">Time Format</p>
            <div className="flex gap-2">
              {[{ id: 'auto', label: 'Auto' }, { id: '12h', label: '12-hour' }, { id: '24h', label: '24-hour' }].map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setDraftPrefs((p) => ({ ...p, timeFormat: tf.id }))}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    draftPrefs.timeFormat === tf.id
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08]'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (activeTab === 'games') {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Registered Games</h2>
        <div className={`p-4 rounded-lg border flex items-center justify-between gap-4 ${draftPrefs.currentActivity ? 'bg-[var(--success)]/15 border-[var(--success)]/40' : 'bg-[var(--bg-base)] border-white/[0.06]'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`h-10 w-10 rounded-md flex items-center justify-center shrink-0 ${draftPrefs.currentActivity ? 'bg-[var(--success)] text-white' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'}`}>
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-bright)] truncate">
                {draftPrefs.currentActivity ? `Playing ${draftPrefs.currentActivity}` : 'No game active'}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {draftPrefs.currentActivity ? 'Visible to friends and server members' : `Auto-detected on ${brand.name} Desktop, or select below on Web`}
              </p>
            </div>
          </div>
          {draftPrefs.currentActivity && (
            <button
              type="button"
              onClick={() => setDraftPrefs((p) => ({ ...p, currentActivity: '' }))}
              className="px-3 py-1.5 rounded-md bg-[var(--bg-base)] border border-white/10 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Clear
            </button>
          )}
        </div>

        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Connect a Game or App</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={customGameInput}
              onChange={(e) => setCustomGameInput(e.target.value)}
              placeholder="Enter game name (e.g. Valorant, Minecraft, GTA V)"
              className="flex-1 px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
            <button
              type="button"
              disabled={!customGameInput.trim()}
              onClick={() => {
                const g = customGameInput.trim()
                if (!g) return
                setDraftPrefs((p) => ({
                  ...p,
                  currentActivity: g,
                  registeredGames: Array.from(new Set([...(p.registeredGames || []), g])),
                }))
                setCustomGameInput('')
              }}
              className="px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Set playing
            </button>
          </div>
          <div className="pt-1">
            <p className="text-[11px] font-medium text-[var(--text-muted)] mb-2">Popular Games</p>
            <div className="flex flex-wrap gap-1.5">
              {['Minecraft', 'Valorant', 'Counter-Strike 2', 'Grand Theft Auto V', 'Roblox', 'League of Legends', 'Fortnite', 'Apex Legends', 'Elden Ring', 'Spotify'].map((g) => {
                const active = draftPrefs.currentActivity === g
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setDraftPrefs((p) => ({ ...p, currentActivity: active ? '' : g }))}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      active ? 'bg-[var(--success)] text-white border-[var(--success)]' : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {g}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (activeTab === 'activity') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Activity Privacy</h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06]">
          <ToggleRow label="Share my activity" description="Shows your online status, active huddles, and running games to friends." checked={draftPrefs.shareActivity} onChange={(v) => setDraftPrefs((p) => ({ ...p, shareActivity: v }))} />
          <ToggleRow label="Share when I update my custom status" checked={draftPrefs.shareStatusActivity} onChange={(v) => setDraftPrefs((p) => ({ ...p, shareStatusActivity: v }))} />
          <ToggleRow label="Allow friends to join my voice huddles" checked={draftPrefs.allowActivityJoining} onChange={(v) => setDraftPrefs((p) => ({ ...p, allowActivityJoining: v }))} />
        </div>
      </div>
    )
  }

  if (activeTab === 'connections') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Connections</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
            Connect external platform accounts to display them on your {brand.name} profile.
          </p>
        </div>

        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
          <p className="text-xs font-semibold text-[var(--text-bright)]">Add a new connection</p>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {CONNECTION_PLATFORMS.map((plat) => (
              <button
                key={plat.id}
                type="button"
                title={`Connect ${plat.name}`}
                aria-label={`Connect ${plat.name}`}
                onClick={() => {
                  setConnectingPlatform(plat)
                  setConnectHandle('')
                  setConnectUrl(plat.base)
                }}
                className={`h-11 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-row-hover)] border flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  connectingPlatform?.id === plat.id ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-white/[0.08]'
                }`}
              >
                <span className="h-7 w-7 rounded-md flex items-center justify-center" style={{ backgroundColor: plat.bg }}>
                  {plat.svg}
                </span>
              </button>
            ))}
          </div>

          {connectingPlatform && (
            <div className="mt-3 p-3.5 rounded-md bg-[var(--bg-surface)] border border-[var(--accent)]/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-bright)]">Connect {connectingPlatform.name}</p>
                <button type="button" onClick={() => setConnectingPlatform(null)} aria-label="Cancel connection" className="p-1 text-[var(--text-muted)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={connectHandle}
                  onChange={(e) => {
                    const val = e.target.value
                    setConnectHandle(val)
                    if (connectingPlatform.id !== 'domain') setConnectUrl(`${connectingPlatform.base}${val.trim()}`)
                  }}
                  placeholder={`Your ${connectingPlatform.name} username`}
                  className="flex-1 px-3 py-1.5 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
                <input
                  type="url"
                  value={connectUrl}
                  onChange={(e) => setConnectUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-3 py-1.5 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
                <button
                  type="button"
                  disabled={!connectHandle.trim()}
                  onClick={() => {
                    const label = `${connectingPlatform.name}: ${connectHandle.trim()}`
                    const url = connectUrl.trim() || connectingPlatform.base
                    setDraftProfile((p) => ({
                      ...p,
                      custom_links: [...(p.custom_links || []), { label, url, platform: connectingPlatform.id }],
                    }))
                    setConnectingPlatform(null)
                    setConnectHandle('')
                    setConnectUrl('')
                  }}
                  className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  Connect
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Linked Auth Providers</p>
          {identities.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Email / Password account</p>
          ) : (
            identities.map((id) => (
              <div key={id.id} className="flex items-center justify-between py-1.5 text-sm">
                <span className="capitalize font-medium text-[var(--text-bright)]">{id.provider}</span>
                <span className="text-xs text-[var(--success)] inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Connected
                </span>
              </div>
            ))
          )}
        </div>

        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Connected Accounts ({(draftProfile.custom_links || []).length})
            </p>
            <button
              type="button"
              onClick={() => setDraftProfile((p) => ({ ...p, custom_links: [...(p.custom_links || []), { label: 'Website', url: 'https://' }] }))}
              className="px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-white/10 text-[var(--text-normal)] hover:text-white text-xs font-medium inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Custom link
            </button>
          </div>
          {(draftProfile.custom_links || []).length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-2">No connections yet. Select a platform above to link it.</p>
          ) : (
            (draftProfile.custom_links || []).map((link, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) => {
                    const next = [...draftProfile.custom_links]
                    next[idx] = { ...next[idx], label: e.target.value }
                    setDraftProfile((p) => ({ ...p, custom_links: next }))
                  }}
                  placeholder="Label"
                  className="w-40 px-2.5 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
                <input
                  type="url"
                  value={link.url}
                  onChange={(e) => {
                    const next = [...draftProfile.custom_links]
                    next[idx] = { ...next[idx], url: e.target.value }
                    setDraftProfile((p) => ({ ...p, custom_links: next }))
                  }}
                  placeholder="https://..."
                  className="flex-1 px-2.5 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                />
                <button
                  type="button"
                  aria-label="Remove connection"
                  onClick={() => setDraftProfile((p) => ({ ...p, custom_links: p.custom_links.filter((_, i) => i !== idx) }))}
                  className="p-1.5 rounded-md text-[var(--danger)] hover:bg-[var(--danger)]/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Developer</h2>
      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06]">
        <ToggleRow label="Developer Mode" description="Enables Copy ID actions in context menus and profile viewers." checked={draftPrefs.developerMode} onChange={(v) => setDraftPrefs((p) => ({ ...p, developerMode: v }))} />
        <ToggleRow label="Application Test Mode" description={`Enables local diagnostics overlays for ${brand.name}.`} checked={draftPrefs.applicationTestMode} onChange={(v) => setDraftPrefs((p) => ({ ...p, applicationTestMode: v }))} />
      </div>
    </div>
  )
}
