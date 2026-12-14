import { useEffect, useRef, useState } from 'react'
import { m } from 'framer-motion'
import { X, Camera, Plus, Volume2, VolumeX, Bell, Loader2, Check, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MotionModal from './MotionModal'
import EmojiPicker from './EmojiPicker'
import { useToast } from '../context/ToastContext'
import { useTheme, THEME_PRESETS } from '../context/ThemeContext'
import { isSoundEnabled, setSoundEnabled } from '../lib/notifications'

const QUICK_EMOJIS = ['💬', '💻', '🎯', '☕', '🔕', '🚀', '🎧', '🏖️']
const BANNER_COLORS = ['#18181b', '#27272a', '#1e293b', '#172554', '#14532d', '#3f3f46']

export default function ProfileSettingsModal({
  isOpen,
  onClose,
  userId,
  profile,
  onUpdateProfile,
  onSignOut,
}) {
  const { toast } = useToast()
  const { theme, setTheme, chatLayout, setChatLayout } = useTheme()
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [bannerColor, setBannerColor] = useState('#18181b')
  const [emoji, setEmoji] = useState('💬')
  const [statusText, setStatusText] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(null)
  const [soundOn, setSoundOn] = useState(isSoundEnabled())
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [saving, setSaving] = useState(false)
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false)
  const [error, setError] = useState('')

  const fileInputRef = useRef(null)
  const moreEmojiRef = useRef(null)

  useEffect(() => {
    if (isOpen && profile) {
      setUsername(profile.username || '')
      setBio(profile.bio || '')
      setBannerColor(profile.banner_color || '#18181b')
      setEmoji(profile.status_emoji || '💬')
      setStatusText(profile.status_text || '')
      setAvatarUrl(profile.avatar || null)
      setSoundOn(isSoundEnabled())
      setError('')
    }
  }, [isOpen, profile])

  const handleAvatarUpload = async (file) => {
    if (!file || !userId) return
    if (file.size > 5 * 1024 * 1024) {
      setError('Avatar must be 5 MB or less.')
      return
    }
    setError('')
    setUploadingAvatar(true)
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const path = `${userId}/${Date.now()}_${safeName}`
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, file, {
          contentType: file.type || 'image/png',
          upsert: true,
        })
      if (upErr) throw upErr

      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      setAvatarUrl(data.publicUrl)
      await onUpdateProfile({ avatar: data.publicUrl })
      toast.success('Avatar updated')
    } catch (err) {
      setError(err?.message || 'Could not upload avatar.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleToggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundEnabled(next)
    toast.info(next ? 'Notification sounds enabled' : 'Notification sounds muted')
  }

  const handleRequestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      toast.error('Browser notifications not supported')
      return
    }
    const perm = await Notification.requestPermission()
    if (perm === 'granted') toast.success('Desktop notifications enabled')
    else toast.info('Desktop notifications dismissed')
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const trimmedName = username.trim()
    if (!trimmedName) {
      setError('Username is required.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await onUpdateProfile({
        username: trimmedName,
        bio: bio.trim(),
        banner_color: bannerColor,
        avatar: avatarUrl,
        status_emoji: statusText.trim() ? emoji : null,
        status_text: statusText.trim() || null,
      })
      toast.success('Profile settings saved')
      onClose()
    } catch (err) {
      setError(err?.message || 'Could not save profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Profile & Settings</h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-950/40 border border-red-900/60 text-red-300 text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="p-5 space-y-5">
        {/* Avatar */}
        <div className="flex items-center gap-4">
          <div className="relative">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={username}
                className="h-16 w-16 rounded-full object-cover border border-white/15"
              />
            ) : (
              <div className="h-16 w-16 rounded-full bg-[#18181d] border border-white/15 text-white text-lg font-bold uppercase flex items-center justify-center">
                {username?.slice(0, 2) || 'ME'}
              </div>
            )}
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              title="Change avatar"
              className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-white text-black border-2 border-[#111115] flex items-center justify-center hover:bg-zinc-200"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
              className="hidden"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{profile?.username}</p>
            <p className="text-xs text-zinc-500 truncate">{profile?.email}</p>
          </div>
        </div>

        {/* Username */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Username
          </label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
          />
        </div>

        {/* Custom Status */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-zinc-400">
            Custom Status
          </label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_EMOJIS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setEmoji(item)}
                className={`h-8 w-8 rounded-lg text-sm flex items-center justify-center border transition-colors ${
                  emoji === item
                    ? 'bg-zinc-800 border-white'
                    : 'bg-[#0c0c0f] border-white/[0.08] hover:border-white/20'
                }`}
              >
                {item}
              </button>
            ))}
            <button
              ref={moreEmojiRef}
              type="button"
              onClick={() => setEmojiPickerOpen((o) => !o)}
              className="h-8 w-8 rounded-lg bg-[#0c0c0f] border border-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center"
              title="More emojis"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <EmojiPicker
            isOpen={emojiPickerOpen}
            anchorRef={moreEmojiRef}
            placement="top"
            onSelect={(picked) => {
              setEmoji(picked)
              setEmojiPickerOpen(false)
            }}
            onClose={() => setEmojiPickerOpen(false)}
          />

          <div className="flex items-center gap-2 bg-[#0c0c0f] border border-white/[0.08] rounded-xl px-3 py-2">
            <span className="text-sm">{emoji}</span>
            <input
              type="text"
              value={statusText}
              onChange={(e) => setStatusText(e.target.value)}
              placeholder="What's your status?"
              maxLength={60}
              className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
            />
          </div>
        </div>

        {/* Bio & Banner Color */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              About Me (Bio)
            </label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Building cool things..."
              maxLength={140}
              className="w-full px-3.5 py-2 bg-[#0c0c0f] border border-white/[0.08] rounded-xl text-xs text-white placeholder-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-white/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Profile Banner Color
            </label>
            <div className="flex items-center gap-2">
              {BANNER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setBannerColor(color)}
                  style={{ backgroundColor: color }}
                  className={`h-6 w-6 rounded-full border transition-transform ${
                    bannerColor === color ? 'border-white scale-110' : 'border-white/20'
                  }`}
                  aria-label={`Banner ${color}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Theme Preset Switcher */}
        <div className="space-y-2 pt-1 border-t border-white/[0.06]">
          <label className="block text-xs font-medium text-zinc-400">
            Appearance Theme
          </label>
          <div className="grid grid-cols-2 gap-2">
            {THEME_PRESETS.map((preset) => {
              const active = theme === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setTheme(preset.id)
                    toast.info(`Theme: ${preset.label}`)
                  }}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-[#0c0c0f] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: preset.swatch }}
                  />
                  <span>{preset.label}</span>
                </button>
              )
            })}
          </div>

          {/* Chat Density / Style */}
          <label className="block text-xs font-medium text-zinc-400 pt-2">
            Chat Message Style
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'cozy', label: 'Discord Cozy' },
              { id: 'bubbles', label: 'WhatsApp Bubbles' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setChatLayout(opt.id)
                  toast.info(`Style: ${opt.label}`)
                }}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  chatLayout === opt.id
                    ? 'bg-white/10 border-white/30 text-white'
                    : 'bg-[#0c0c0f] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="space-y-2 pt-1 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={handleToggleSound}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0c0c0f] border border-white/[0.08] flex items-center justify-between text-xs text-zinc-200 hover:border-white/20"
          >
            <span className="flex items-center gap-2">
              {soundOn ? (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-zinc-500" />
              )}
              <span>Notification Sounds</span>
            </span>
            <span className={soundOn ? 'text-emerald-400 font-medium' : 'text-zinc-500'}>
              {soundOn ? 'On' : 'Off'}
            </span>
          </button>

          {typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
            <button
              type="button"
              onClick={handleRequestBrowserNotifications}
              className="w-full px-3 py-2 rounded-xl bg-[#0c0c0f] border border-white/[0.08] flex items-center justify-center gap-2 text-xs text-zinc-400 hover:text-white hover:border-white/20"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Enable Desktop Notifications</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2.5 rounded-xl bg-[#0c0c0f] border border-white/[0.08] text-red-400 hover:bg-red-950/30 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 flex items-center justify-center gap-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </MotionModal>
  )
}
