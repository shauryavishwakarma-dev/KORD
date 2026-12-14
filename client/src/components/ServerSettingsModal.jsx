import { useEffect, useState } from 'react'
import {
  X,
  Shield,
  Clock,
  UserMinus,
  Plus,
  Trash2,
  Users,
  Sliders,
  Loader2,
  ArrowLeft,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import DeleteConfirmModal from './DeleteConfirmModal'

const ROLE_COLORS = ['var(--text-muted)', 'var(--text-bright)', 'var(--success)', 'var(--accent)', 'var(--warning)', 'var(--danger)']
const SLOWMODE_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '5s', value: 5 },
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '60s', value: 60 },
]
const DISAPPEAR_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '24 hours', value: 86400 },
  { label: '7 days', value: 604800 },
]

export default function ServerSettingsModal({
  isOpen,
  onClose,
  community,
  conversation,
  members = [],
  roles = [],
  currentUserId,
  initialTab = 'overview',
  onRefresh,
  onServerDeleted,
}) {
  const { toast } = useToast()
  const isOwner = community?.owner_id === currentUserId
  const [tab, setTab] = useState(initialTab)
  const [serverName, setServerName] = useState('')
  const [serverIcon, setServerIcon] = useState('')
  const [savingOverview, setSavingOverview] = useState(false)
  const [roleName, setRoleName] = useState('')
  const [roleColor, setRoleColor] = useState(ROLE_COLORS[2])
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setServerName(community?.name || '')
    setServerIcon(community?.icon || '')
    setTab(community ? initialTab : 'channel')
  }, [isOpen, community, initialTab])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleteModalOpen) {
        onClose?.()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, deleteModalOpen, onClose])

  if (!isOpen) return null

  const handleSaveOverview = async (e) => {
    e.preventDefault()
    if (!community?.id || !serverName.trim() || savingOverview) return
    setSavingOverview(true)
    const { error } = await supabase
      .from('communities')
      .update({
        name: serverName.trim(),
        icon: serverIcon.trim() || null,
      })
      .eq('id', community.id)
    setSavingOverview(false)
    if (error) {
      toast.error(error.message || 'Could not update server')
    } else {
      toast.success('Server overview updated')
      onRefresh?.()
    }
  }

  const handleUpdateConv = async (patch) => {
    if (!conversation?.id) return
    const { error } = await supabase
      .from('conversations')
      .update(patch)
      .eq('id', conversation.id)
    if (error) {
      toast.error(error.message || 'Could not update channel')
    } else {
      toast.success('Channel settings updated')
      onRefresh?.()
    }
  }

  const handleCreateRole = async (e) => {
    e.preventDefault()
    if (!community?.id || !roleName.trim()) return
    const { error } = await supabase.from('server_roles').insert({
      community_id: community.id,
      name: roleName.trim(),
      color: roleColor,
      can_manage_channels: true,
      can_kick: true,
    })
    if (error) toast.error(error.message)
    else {
      toast.success(`Role "${roleName.trim()}" created`)
      setRoleName('')
      onRefresh?.()
    }
  }

  const handleAssignRole = async (memberId, customRoleId) => {
    if (!community?.id) return
    const { error } = await supabase
      .from('community_members')
      .update({ custom_role_id: customRoleId || null })
      .eq('community_id', community.id)
      .eq('user_id', memberId)
    if (error) toast.error(error.message)
    else {
      toast.success('Role updated')
      onRefresh?.()
    }
  }

  const handleKickMember = async (memberId, username) => {
    if (!community?.id || memberId === currentUserId) return
    const { error } = await supabase
      .from('community_members')
      .delete()
      .eq('community_id', community.id)
      .eq('user_id', memberId)
    if (error) toast.error(error.message)
    else {
      toast.info(`Removed ${username}`)
      onRefresh?.()
    }
  }

  const handleDeleteServer = async () => {
    if (!community?.id) return
    const { error } = await supabase.rpc('delete_community', {
      p_community_id: community.id,
    })
    if (error) {
      toast.error(error.message || 'Could not delete server')
      throw error
    }
    toast.success(`Deleted "${community.name}"`)
    onServerDeleted?.(community.id)
    onClose?.()
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col md:flex-row bg-[var(--bg-elevated)] text-[var(--text-normal)]">
      {/* Mobile Top Bar + Tab Strip */}
      <div className="md:hidden shrink-0 bg-[var(--bg-surface)] border-b border-white/[0.06]">
        <div className="h-12 px-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-bright)]"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-sm font-semibold text-[var(--text-bright)] truncate">
            {community ? community.name : 'Channel Settings'}
          </h2>
        </div>
        <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto">
          {community && (
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium shrink-0 ${
                tab === 'overview' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-base)] text-[var(--text-muted)]'
              }`}
            >
              Overview
            </button>
          )}
          {community && (
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium shrink-0 ${
                tab === 'roles' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-base)] text-[var(--text-muted)]'
              }`}
            >
              Roles
            </button>
          )}
          {community && (
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium shrink-0 ${
                tab === 'members' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-base)] text-[var(--text-muted)]'
              }`}
            >
              Members
            </button>
          )}
          {conversation && (
            <button
              type="button"
              onClick={() => setTab('channel')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium shrink-0 ${
                tab === 'channel' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-base)] text-[var(--text-muted)]'
              }`}
            >
              Slowmode
            </button>
          )}
          {community && isOwner && (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="px-3 py-1.5 rounded-[4px] text-xs font-medium shrink-0 bg-[var(--danger-hover)]/15 text-[var(--danger)]"
            >
              Delete Server
            </button>
          )}
        </div>
      </div>

      {/* Left Navigation Rail (218px, var(--bg-surface), desktop) */}
      <aside className="hidden md:flex w-[218px] shrink-0 bg-[var(--bg-surface)] flex-col items-end py-14 px-2 border-r border-white/[0.04]">
        <div className="w-[192px] space-y-0.5">
          <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
            {community ? community.name : 'Channel Settings'}
          </p>

          {community && (
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`w-full px-2.5 py-1.5 rounded-[4px] text-sm font-medium flex items-center gap-2 text-left transition-colors ${
                tab === 'overview'
                  ? 'bg-[#404249] text-[var(--text-bright)]'
                  : 'text-[var(--text-normal)] hover:bg-[#35373C] hover:text-[var(--text-normal)]'
              }`}
            >
              <Sliders className="h-4 w-4 shrink-0" />
              <span>Overview</span>
            </button>
          )}

          {community && (
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`w-full px-2.5 py-1.5 rounded-[4px] text-sm font-medium flex items-center gap-2 text-left transition-colors ${
                tab === 'roles'
                  ? 'bg-[#404249] text-[var(--text-bright)]'
                  : 'text-[var(--text-normal)] hover:bg-[#35373C] hover:text-[var(--text-normal)]'
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              <span>Roles</span>
            </button>
          )}

          {community && (
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`w-full px-2.5 py-1.5 rounded-[4px] text-sm font-medium flex items-center gap-2 text-left transition-colors ${
                tab === 'members'
                  ? 'bg-[#404249] text-[var(--text-bright)]'
                  : 'text-[var(--text-normal)] hover:bg-[#35373C] hover:text-[var(--text-normal)]'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>Members</span>
            </button>
          )}

          {conversation && (
            <button
              type="button"
              onClick={() => setTab('channel')}
              className={`w-full px-2.5 py-1.5 rounded-[4px] text-sm font-medium flex items-center gap-2 text-left transition-colors ${
                tab === 'channel'
                  ? 'bg-[#404249] text-[var(--text-bright)]'
                  : 'text-[var(--text-normal)] hover:bg-[#35373C] hover:text-[var(--text-normal)]'
              }`}
            >
              <Clock className="h-4 w-4 shrink-0" />
              <span>Slowmode &amp; Timer</span>
            </button>
          )}

          {community && isOwner && (
            <>
              <div className="my-2 h-px bg-white/[0.06]" />
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="w-full px-2.5 py-1.5 rounded-[4px] text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-hover)]/15 flex items-center justify-between transition-colors"
              >
                <span>Delete Server</span>
                <Trash2 className="h-4 w-4 shrink-0" />
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto py-6 px-4 md:py-14 md:px-10">
        {/* Top-Right ESC Close Button (desktop) */}
        <div className="hidden md:flex fixed top-12 right-10 flex-col items-center gap-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="h-9 w-9 rounded-full border-2 border-[var(--text-muted)] text-[var(--text-muted)] hover:text-[var(--text-bright)] hover:border-[var(--text-bright)] flex items-center justify-center transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">ESC</span>
        </div>

        <div className="max-w-[660px] space-y-6">
          {tab === 'overview' && community && (
            <form onSubmit={handleSaveOverview} className="space-y-5">
              <h2 className="text-xl font-bold text-[var(--text-bright)]">Server Overview</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-1.5">
                    Server Name
                  </label>
                  <input
                    type="text"
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    disabled={!isOwner}
                    required
                    className="w-full px-3 py-2 rounded-[3px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)] disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-1.5">
                    Icon Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={serverIcon}
                    onChange={(e) => setServerIcon(e.target.value)}
                    disabled={!isOwner}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-[3px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)] disabled:opacity-60"
                  />
                </div>
              </div>

              {isOwner && (
                <button
                  type="submit"
                  disabled={!serverName.trim() || savingOverview}
                  className="px-4 py-2 rounded-[3px] bg-[#248046] hover:bg-[#1A6334] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingOverview && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              )}

              <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)]">
                  Shareable Invite Link
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 rounded bg-[var(--bg-base)] border border-white/[0.08] text-xs font-mono text-[var(--text-bright)] truncate">
                    {typeof window !== 'undefined' ? `${window.location.origin}/invite/${community.invite_code}` : `/invite/${community.invite_code}`}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      const url = `${window.location.origin}/invite/${community.invite_code}`
                      await navigator.clipboard.writeText(url)
                      toast.success('Invite link copied')
                    }}
                    className="px-3 py-2 rounded bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shrink-0"
                  >
                    Copy Invite Link
                  </button>
                </div>
              </div>
            </form>
          )}

          {tab === 'roles' && community && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-[var(--text-bright)]">Roles</h2>
              <form onSubmit={handleCreateRole} className="space-y-3 p-4 rounded-[4px] bg-[var(--bg-surface)]">
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)]">
                  Create Custom Role
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="Moderator"
                    className="flex-1 px-3 py-2 rounded-[3px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-[3px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create Role
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {ROLE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setRoleColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-5 w-5 rounded-full border ${
                        roleColor === c ? 'border-white scale-110' : 'border-white/20'
                      }`}
                    />
                  ))}
                </div>
              </form>

              <div className="space-y-1.5">
                {roles.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No custom roles created yet.</p>
                ) : (
                  roles.map((r) => (
                    <div
                      key={r.id}
                      className="px-3 py-2 rounded-[4px] bg-[var(--bg-surface)] flex items-center justify-between"
                    >
                      <span className="text-sm font-medium flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: r.color || 'var(--text-muted)' }}
                        />
                        {r.name}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'members' && community && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[var(--text-bright)]">
                Server Members ({members.length})
              </h2>
              <div className="space-y-1.5">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[4px] bg-[var(--bg-surface)]"
                  >
                    <span
                      className="text-sm font-medium truncate"
                      style={{ color: m.role_color || 'var(--text-bright)' }}
                    >
                      {m.username}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={m.custom_role_id || ''}
                        onChange={(e) => handleAssignRole(m.id, e.target.value)}
                        className="bg-[var(--bg-base)] border border-white/[0.08] rounded-[3px] px-2 py-1 text-xs text-[var(--text-normal)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
                      >
                        <option value="">No custom role</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      {m.id !== currentUserId && m.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => handleKickMember(m.id, m.username)}
                          title="Kick Member"
                          className="p-1.5 rounded-[3px] text-[var(--danger)] hover:bg-[var(--danger-hover)]/15"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'channel' && conversation && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-[var(--text-bright)]">
                {conversation.name ? `#${conversation.name} Settings` : 'Channel Settings'}
              </h2>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-2">
                  Slowmode Cooldown
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {SLOWMODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleUpdateConv({ slowmode_seconds: opt.value })}
                      className={`py-2 rounded-[3px] border text-xs font-medium ${
                        (conversation.slowmode_seconds || 0) === opt.value
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                          : 'bg-[var(--bg-base)] border-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-normal)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-normal)] mb-2">
                  Disappearing Messages
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {DISAPPEAR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleUpdateConv({ disappearing_seconds: opt.value })}
                      className={`py-2 rounded-[3px] border text-xs font-medium ${
                        (conversation.disappearing_seconds || 0) === opt.value
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                          : 'bg-[var(--bg-base)] border-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-normal)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <DeleteConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title={`Delete '${community?.name}'`}
        description={`Are you sure you want to delete ${community?.name}? This action cannot be undone and will permanently delete all channels and messages.`}
        requireTypedName={community?.name || ''}
        confirmLabel="Delete Server"
        onConfirm={handleDeleteServer}
      />
    </div>
  )
}
