import { useRef } from 'react'
import { Camera } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import DecoratedAvatar from '../DecoratedAvatar'
import ProfileEffectOverlay from '../ProfileEffectOverlay'
import ProfileFrameOverlay from '../ProfileFrameOverlay'
import { isProUser, PRO_ANIMATED_BANNERS } from '../../lib/pro'
import ProBadge from '../icons/ProBadge'
import {
  COSMETIC_BADGES,
  COSMETIC_DECORATIONS,
  COSMETIC_NAMEPLATES,
  PROFILE_EFFECTS,
  PROFILE_FRAMES,
  getBannerStyle,
  getNameplateCssClass,
} from '../../lib/cosmetics'

export default function ProfileCosmeticsTab({
  activeTab,
  userId,
  profile,
  draftProfile,
  setDraftProfile,
  unlockedSet,
  onCloseOverlay,
  onOpenQuestsPage,
}) {
  const { toast } = useToast()
  const avatarInputRef = useRef(null)
  const bannerInputRef = useRef(null)

  const handleUploadImage = async (file, bucket, field) => {
    if (!file || !userId) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5 MB')
      return
    }
    try {
      const ext = file.name.split('.').pop() || 'png'
      const path = `${userId}/${field}-${Date.now()}.${ext}`
      const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true })
      if (error) throw error
      const { data } = supabase.storage.from(bucket).getPublicUrl(path)
      setDraftProfile((prev) => ({ ...prev, [field]: data.publicUrl }))
      toast.success('Image uploaded, save changes to apply')
    } catch (err) {
      toast.error(err?.message || 'Upload failed')
    }
  }

  if (activeTab === 'inventory') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
            Quests &amp; Inventory
          </h2>
          <button
            type="button"
            onClick={() => {
              onCloseOverlay?.()
              onOpenQuestsPage?.()
            }}
            className="px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            Browse quests
          </button>
        </div>

        {unlockedSet.size === 0 ? (
          <div className="p-8 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] text-center space-y-2">
            <p className="text-sm font-medium text-[var(--text-bright)]">No cosmetics unlocked yet</p>
            <p className="text-xs text-[var(--text-muted)]">
              Complete daily quests to earn Orbs and unlock items in the Shop.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COSMETIC_DECORATIONS.filter((f) => unlockedSet.has(f.id)).map((f) => {
              const equipped = draftProfile.avatar_decoration === f.id
              return (
                <div key={f.id} className="p-3 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-bright)]">{f.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Avatar Decoration</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftProfile((p) => ({ ...p, avatar_decoration: equipped ? '' : f.id }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    {equipped ? 'Unequip' : 'Equip'}
                  </button>
                </div>
              )
            })}
            {PROFILE_EFFECTS.filter((ef) => unlockedSet.has(ef.id)).map((ef) => {
              const equipped = draftProfile.profile_effect === ef.id
              return (
                <div key={ef.id} className="p-3 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-bright)]">{ef.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Profile Effect</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftProfile((p) => ({ ...p, profile_effect: equipped ? '' : ef.id }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    {equipped ? 'Unequip' : 'Equip'}
                  </button>
                </div>
              )
            })}
            {PROFILE_FRAMES.filter((fr) => unlockedSet.has(fr.id)).map((fr) => {
              const equipped = draftProfile.profile_frame === fr.id
              return (
                <div key={fr.id} className="p-3 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-bright)]">{fr.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Profile Frame</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftProfile((p) => ({ ...p, profile_frame: equipped ? '' : fr.id }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    {equipped ? 'Unequip' : 'Equip'}
                  </button>
                </div>
              )
            })}
            {COSMETIC_NAMEPLATES.filter((np) => unlockedSet.has(np.id)).map((np) => {
              const equipped = draftProfile.nameplate_style === np.id
              return (
                <div key={np.id} className="p-3 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className={`text-sm font-semibold ${np.cssClass}`}>{np.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Nameplate</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftProfile((p) => ({ ...p, nameplate_style: equipped ? '' : np.id }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    {equipped ? 'Unequip' : 'Equip'}
                  </button>
                </div>
              )
            })}
            {COSMETIC_BADGES.filter((b) => unlockedSet.has(b.id)).map((b) => {
              const equipped = (draftProfile.equipped_badges || []).includes(b.id)
              return (
                <div key={b.id} className="p-3 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-bright)]">{b.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Profile Badge</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftProfile((p) => {
                        const cur = Array.isArray(p.equipped_badges) ? p.equipped_badges : []
                        return {
                          ...p,
                          equipped_badges: equipped ? cur.filter((id) => id !== b.id) : [...cur.slice(-4), b.id],
                        }
                      })
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      equipped ? 'bg-[var(--bg-surface)] text-[var(--text-normal)]' : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    {equipped ? 'Unequip' : 'Equip'}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Profiles</h2>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-6 items-start">
        <div className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={draftProfile.username || ''}
              onChange={(e) => setDraftProfile((p) => ({ ...p, username: e.target.value }))}
              className="w-full px-3 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Pronouns
            </label>
            <input
              type="text"
              maxLength={32}
              value={draftProfile.pronouns || ''}
              onChange={(e) => setDraftProfile((p) => ({ ...p, pronouns: e.target.value }))}
              placeholder="e.g. they/them"
              className="w-full px-3 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              About Me
            </label>
            <textarea
              rows={3}
              maxLength={190}
              value={draftProfile.bio || ''}
              onChange={(e) => setDraftProfile((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Write a short bio..."
              className="w-full px-3 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadImage(e.target.files?.[0], 'avatars', 'avatar')}
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload avatar</span>
            </button>

            <input
              ref={bannerInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadImage(e.target.files?.[0], 'avatars', 'banner_url')}
            />
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              className="px-3 py-1.5 rounded-md bg-[var(--bg-base)] border border-white/10 text-[var(--text-normal)] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span>Upload banner</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Banner Color
            </label>
            <input
              type="color"
              value={draftProfile.banner_color || '#18181b'}
              onChange={(e) => setDraftProfile((p) => ({ ...p, banner_color: e.target.value, banner_url: '', equipped_banner: '' }))}
              className="h-9 w-16 rounded-md cursor-pointer bg-transparent border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Animated Banners
              </label>
              <ProBadge />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDraftProfile((p) => ({ ...p, equipped_banner: '' }))}
                className={`px-2.5 py-1.5 rounded-md border text-xs font-medium ${
                  !draftProfile.equipped_banner
                    ? 'bg-[var(--bg-row-active)] border-[var(--accent)] text-[var(--text-bright)]'
                    : 'bg-[var(--bg-base)] border-white/[0.08] text-[var(--text-muted)]'
                }`}
              >
                None
              </button>
              {PRO_ANIMATED_BANNERS.map((b) => {
                const locked = !isProUser(profile)
                const active = draftProfile.equipped_banner === b.id
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={locked}
                    onClick={() => setDraftProfile((p) => ({ ...p, equipped_banner: b.id, banner_url: '' }))}
                    title={locked ? 'Requires Pro membership' : b.name}
                    className={`px-2.5 py-1.5 rounded-md border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                      active
                        ? 'bg-[var(--bg-row-active)] border-[var(--accent)] text-[var(--text-bright)]'
                        : 'bg-[var(--bg-base)] border-white/[0.08] text-[var(--text-normal)]'
                    } ${locked ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span className="h-3 w-3 rounded-sm shrink-0" style={{ backgroundImage: b.gradient }} />
                    <span>{b.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Decoration
              </label>
              <select
                value={draftProfile.avatar_decoration || ''}
                onChange={(e) => setDraftProfile((p) => ({ ...p, avatar_decoration: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <option value="">None</option>
                {COSMETIC_DECORATIONS.filter((f) => unlockedSet.has(f.id)).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Profile Frame
              </label>
              <select
                value={draftProfile.profile_frame || ''}
                onChange={(e) => setDraftProfile((p) => ({ ...p, profile_frame: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <option value="">None</option>
                {PROFILE_FRAMES.filter((fr) => unlockedSet.has(fr.id)).map((fr) => (
                  <option key={fr.id} value={fr.id}>
                    {fr.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Nameplate
              </label>
              <select
                value={draftProfile.nameplate_style || ''}
                onChange={(e) => setDraftProfile((p) => ({ ...p, nameplate_style: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <option value="">Default</option>
                {COSMETIC_NAMEPLATES.filter((n) => unlockedSet.has(n.id)).map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Profile Effect
              </label>
              <select
                value={draftProfile.profile_effect || ''}
                onChange={(e) => setDraftProfile((p) => ({ ...p, profile_effect: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <option value="">None</option>
                {PROFILE_EFFECTS.filter((ef) => unlockedSet.has(ef.id)).map((ef) => (
                  <option key={ef.id} value={ef.id}>
                    {ef.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Live Profile Card Preview */}
        <div className="rounded-lg overflow-hidden bg-[var(--bg-base)] border border-white/[0.08] relative">
          <ProfileEffectOverlay effectId={draftProfile.profile_effect} />
          <ProfileFrameOverlay frameId={draftProfile.profile_frame} />
          <div
            className="h-20"
            style={getBannerStyle(draftProfile.equipped_banner, draftProfile.banner_color, draftProfile.banner_url)}
          />
          <div className="px-4 pb-4 relative z-20">
            <div className="-mt-8 mb-2 inline-block">
              <DecoratedAvatar
                src={draftProfile.avatar}
                username={draftProfile.username}
                decorationId={draftProfile.avatar_decoration}
                sizeClass="h-14 w-14"
                textClass="text-sm"
                borderClass="border-4 border-[var(--bg-base)]"
              />
            </div>
            <p className={`text-sm font-semibold text-[var(--text-bright)] ${getNameplateCssClass(draftProfile.nameplate_style)}`}>
              {draftProfile.username || 'Username'}
            </p>
            {draftProfile.pronouns && <p className="text-[11px] text-[var(--text-muted)]">{draftProfile.pronouns}</p>}
            {draftProfile.status_text && (
              <p className="text-xs text-[var(--text-normal)] mt-1">
                {draftProfile.status_emoji} {draftProfile.status_text}
              </p>
            )}
            <p className="text-xs text-[var(--text-muted)] mt-2 whitespace-pre-wrap">
              {draftProfile.bio || 'No bio set.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
