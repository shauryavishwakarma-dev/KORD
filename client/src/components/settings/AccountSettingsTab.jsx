import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import DecoratedAvatar from '../DecoratedAvatar'
import { getBannerStyle } from '../../lib/cosmetics'
import { brand } from '../../config/brand'

export default function AccountSettingsTab({
  activeTab,
  profile,
  draftProfile,
  streamerMode,
  onEditProfiles,
  onCloseOverlay,
}) {
  const { toast } = useToast()
  const [newPassword, setNewPassword] = useState('')
  const [updatingPassword, setUpdatingPassword] = useState(false)

  const maskEmail = (email) => {
    if (!email) return 'Not set'
    if (!streamerMode) return email
    const [u, d] = email.split('@')
    return `${u.slice(0, 2)}••••@${d || '•••'}`
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    setUpdatingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword('')
      toast.success('Password updated')
    } catch (err) {
      toast.error(err?.message || 'Could not update password')
    } finally {
      setUpdatingPassword(false)
    }
  }

  if (activeTab === 'devices') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
          Devices &amp; Sessions
        </h2>
        <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-2 text-sm">
          <p className="font-semibold text-[var(--text-bright)]">Current Session</p>
          <p className="text-xs font-mono text-[var(--text-muted)] break-all">
            {typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Client'}
          </p>
          <p className="text-xs text-[var(--success)] font-medium">Active now</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">Account</h2>
      <div className="rounded-lg overflow-hidden bg-[var(--bg-base)] border border-white/[0.06]">
        <div
          className="h-24"
          style={getBannerStyle(draftProfile.equipped_banner, draftProfile.banner_color, draftProfile.banner_url)}
        />
        <div className="px-5 pb-5">
          <div className="flex items-end justify-between -mt-8 mb-4">
            <div className="flex items-end gap-3">
              <DecoratedAvatar
                src={draftProfile.avatar}
                username={draftProfile.username}
                decorationId={draftProfile.avatar_decoration}
                sizeClass="h-16 w-16"
                textClass="text-lg"
                borderClass="border-4 border-[var(--bg-base)]"
              />
              <div>
                <p className="text-base font-semibold tracking-[-0.01em] text-[var(--text-bright)]">
                  {draftProfile.username}
                </p>
                {draftProfile.pronouns && (
                  <p className="text-xs text-[var(--text-muted)]">{draftProfile.pronouns}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onEditProfiles}
              className="px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Edit profile
            </button>
          </div>

          <div className="p-4 rounded-md bg-[var(--bg-surface)] border border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="uppercase font-semibold text-[var(--text-muted)] text-[10px] tracking-wider">Username</p>
                <p className="text-[var(--text-bright)] mt-0.5">{draftProfile.username}</p>
              </div>
              <button
                type="button"
                onClick={onEditProfiles}
                className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] text-[var(--text-normal)] hover:text-white transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Edit
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="uppercase font-semibold text-[var(--text-muted)] text-[10px] tracking-wider">Email</p>
                <p className="text-[var(--text-bright)] mt-0.5">{maskEmail(profile?.email)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleChangePassword} className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.06] space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text-bright)]">Password &amp; Authentication</h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 characters)"
            className="flex-1 px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={updatingPassword || !newPassword}
            className="px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold disabled:opacity-50 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {updatingPassword ? 'Updating...' : 'Change password'}
          </button>
        </div>
      </form>

      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-[var(--danger)]/30 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--text-bright)]">Sign out all devices</p>
          <p className="text-xs text-[var(--text-muted)]">Revoke all active {brand.name} sessions everywhere.</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut({ scope: 'global' })
            onCloseOverlay?.()
          }}
          className="px-3 py-1.5 rounded-md border border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          Sign out all
        </button>
      </div>
    </div>
  )
}
