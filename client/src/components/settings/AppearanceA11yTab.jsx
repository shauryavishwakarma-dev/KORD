import { useTheme } from '../../context/ThemeContext'
import { ToggleRow } from './SettingsControls'
import { brand } from '../../config/brand'

export default function AppearanceA11yTab({ activeTab, draftPrefs, setDraftPrefs }) {
  const { theme, setTheme } = useTheme()

  if (activeTab === 'accessibility') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
          Accessibility
        </h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-2">
          <ToggleRow
            label="Enable reduced motion"
            description={`Minimizes animations and transitions across ${brand.name}.`}
            checked={draftPrefs.reducedMotion}
            onChange={(v) => setDraftPrefs((p) => ({ ...p, reducedMotion: v }))}
          />
          <ToggleRow
            label="High-contrast focus rings"
            description="Displays bold keyboard focus outlines on all interactive controls."
            checked={draftPrefs.highContrastFocus}
            onChange={(v) => setDraftPrefs((p) => ({ ...p, highContrastFocus: v }))}
          />
          <ToggleRow
            label="Always underline links"
            description="Adds visible underlines to clickable links in messages."
            checked={draftPrefs.underlineLinks}
            onChange={(v) => setDraftPrefs((p) => ({ ...p, underlineLinks: v }))}
          />
          <div className="pt-3">
            <div className="flex justify-between text-xs mb-1">
              <span className="font-medium text-[var(--text-bright)]">Color saturation</span>
              <span className="font-mono tabular-nums text-[var(--text-muted)]">{draftPrefs.saturation}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              value={draftPrefs.saturation}
              onChange={(e) => setDraftPrefs((p) => ({ ...p, saturation: Number(e.target.value) }))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Appearance</h2>

      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
            Default Themes
          </p>
          <div className="flex flex-wrap gap-3">
            {[
              { id: 'discord', label: `${brand.name} Dark`, swatch: '#20222b' },
              { id: 'obsidian', label: 'Midnight AMOLED', swatch: '#050507' },
              { id: 'carbon', label: 'Slate', swatch: '#0c0c0f' },
              { id: 'midnight', label: 'Deep Indigo', swatch: '#1e1b4b' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                title={t.label}
                aria-label={t.label}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  theme === t.id
                    ? 'bg-[var(--bg-row-active)] border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] border-white/[0.08] hover:border-white/20'
                }`}
              >
                <span className="h-9 w-9 rounded-full border border-white/15" style={{ backgroundColor: t.swatch }} />
                <span className="text-[11px] font-medium text-[var(--text-bright)]">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Accent Color
            </p>
            {draftPrefs.colorThemeAccent && (
              <button
                type="button"
                onClick={() => setDraftPrefs((p) => ({ ...p, colorThemeAccent: '' }))}
                className="text-[11px] text-[var(--text-link)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Reset accent
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {[
              { name: 'Indigo', color: '#6366f1' },
              { name: 'Crimson', color: '#e11d48' },
              { name: 'Emerald', color: '#10b981' },
              { name: 'Sky', color: '#0ea5e9' },
              { name: 'Amber', color: '#f59e0b' },
              { name: 'Violet', color: '#8b5cf6' },
              { name: 'Rose', color: '#ec4899' },
              { name: 'Teal', color: '#14b8a6' },
            ].map((c) => {
              const active = draftPrefs.colorThemeAccent === c.color
              return (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  aria-label={`${c.name} accent`}
                  onClick={() => setDraftPrefs((p) => ({ ...p, colorThemeAccent: c.color }))}
                  className={`h-8 w-8 rounded-full border-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active ? 'border-white' : 'border-white/15 hover:border-white/40'
                  }`}
                  style={{ backgroundColor: c.color }}
                />
              )
            })}
          </div>
        </div>
      </div>

      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Messages</p>
        <div className="grid grid-cols-2 gap-2">
          {['cozy', 'compact'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDraftPrefs((p) => ({ ...p, messageDisplay: mode }))}
              className={`px-3 py-2 rounded-md text-xs font-medium capitalize border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                draftPrefs.messageDisplay === mode
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-[var(--text-bright)]">Chat font scaling</span>
            <span className="font-mono tabular-nums text-[var(--text-muted)]">{draftPrefs.fontSize}px</span>
          </div>
          <input
            type="range"
            min={12}
            max={20}
            value={draftPrefs.fontSize}
            onChange={(e) => setDraftPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        <ToggleRow
          label="Show images, videos, and files"
          checked={draftPrefs.inlineMedia}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, inlineMedia: v }))}
        />
        <ToggleRow
          label="Show website and link previews"
          checked={draftPrefs.linkPreviews}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, linkPreviews: v }))}
        />
        <ToggleRow
          label="Show emoji reactions"
          checked={draftPrefs.showEmojiReactions}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, showEmojiReactions: v }))}
        />
        <ToggleRow
          label="Open threads in split view"
          checked={draftPrefs.splitViewThreads}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, splitViewThreads: v }))}
        />
        <ToggleRow
          label="Show user avatars"
          checked={draftPrefs.showUserAvatars}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, showUserAvatars: v }))}
        />
        <div className="pt-1">
          <label className="block text-sm font-medium text-[var(--text-bright)] mb-1">
            Show spoiler content
          </label>
          <select
            value={draftPrefs.spoilerMode}
            onChange={(e) => setDraftPrefs((p) => ({ ...p, spoilerMode: e.target.value }))}
            className="w-full px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <option value="on_click">On click</option>
            <option value="always">Always</option>
            <option value="never">Only in DMs</option>
          </select>
        </div>
      </div>

      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">Chat Box</p>
        <ToggleRow
          label="Preview emoji, mentions, and markdown as you type"
          checked={draftPrefs.emojiAutocomplete}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, emojiAutocomplete: v }))}
        />
        <ToggleRow
          label="Automatically convert emoticons to emoji"
          checked={draftPrefs.autoConvertEmoticons}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, autoConvertEmoticons: v }))}
        />
        <ToggleRow
          label="Press Enter to send"
          checked={draftPrefs.enterToSend}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, enterToSend: v }))}
        />
        <ToggleRow
          label="Show send message button"
          checked={draftPrefs.sendMessageButton}
          onChange={(v) => setDraftPrefs((p) => ({ ...p, sendMessageButton: v }))}
        />
      </div>

      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Search: Default DM scope
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { id: 'selected', label: 'Selected DM only' },
              { id: 'all', label: 'All DMs' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setDraftPrefs((p) => ({ ...p, searchScope: s.id }))}
                className={`px-3 py-2 rounded-md text-xs font-medium border text-left transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  draftPrefs.searchScope === s.id
                    ? 'bg-[var(--bg-row-active)] text-[var(--text-bright)] border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-normal)] border-white/[0.08]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-white/[0.06]">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Streamer Mode
          </p>
          <ToggleRow
            label="Enable Streamer Mode"
            description="Masks emails, invite codes, and disables notification sounds and popups."
            checked={draftPrefs.streamerMode}
            onChange={(v) => setDraftPrefs((p) => ({ ...p, streamerMode: v }))}
          />
        </div>
      </div>
    </div>
  )
}
