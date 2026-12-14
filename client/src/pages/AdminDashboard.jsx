import { useCallback, useEffect, useState } from 'react'
import {
  ShieldAlert,
  Users,
  Flag,
  Award,
  Megaphone,
  RefreshCw,
  Ban,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { brand, currency } from '../config/brand'

export default function AdminDashboard({ isDemo = false }) {
  const { user, profile } = useAuth()
  const { toast } = useToast()

  const [tab, setTab] = useState('overview') // 'overview' | 'users' | 'reports' | 'economy' | 'broadcast'
  const [loading, setLoading] = useState(false)
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [userSearch, setUserSearch] = useState('')
  const [reports, setReports] = useState([])
  const [quests, setQuests] = useState([])
  const [shopItems, setShopItems] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [broadcastMsg, setBroadcastMsg] = useState('')
  const [broadcastSeverity, setBroadcastSeverity] = useState('info')

  const isAuthorized = Boolean(profile?.is_admin) || isDemo

  const loadData = useCallback(async () => {
    if (!isAuthorized) return
    if (isDemo) {
      setOverview({
        total_users: 1284,
        active_24h: 342,
        active_7d: 891,
        total_messages: 48210,
        total_servers: 64,
        open_reports: 2,
        pro_subscribers: 96,
        total_orbs: 184500,
      })
      return
    }
    setLoading(true)
    try {
      const [ovRes, uRes, rRes, qRes, sRes, aRes] = await Promise.all([
        supabase.rpc('admin_get_overview'),
        supabase
          .from('profiles')
          .select('id, username, email, plan_tier, orbs_balance, is_admin, is_suspended, last_seen_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('user_reports')
          .select('id, reporter_id, target_user_id, message_id, reason, status, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase.from('daily_quests').select('*').order('id'),
        supabase.from('shop_items').select('*').order('category').order('orb_price'),
        supabase.from('system_announcements').select('*').order('created_at', { ascending: false }).limit(10),
      ])
      if (!ovRes.error) setOverview(ovRes.data)
      if (!uRes.error) setUsers(uRes.data || [])
      if (!rRes.error) setReports(rRes.data || [])
      if (!qRes.error) setQuests(qRes.data || [])
      if (!sRes.error) setShopItems(sRes.data || [])
      if (!aRes.error) setAnnouncements(aRes.data || [])
    } catch (err) {
      toast.error(err?.message || 'Failed to load admin console')
    } finally {
      setLoading(false)
    }
  }, [isAuthorized, isDemo, toast])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (!isAuthorized) {
    return (
      <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full p-6 rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] text-center space-y-2">
          <ShieldAlert className="h-6 w-6 text-[var(--danger)] mx-auto" aria-hidden="true" />
          <h1 className="text-base font-semibold text-[var(--text-bright)]">Admin Access Required</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Your account does not have super-admin permissions.
          </p>
        </div>
      </main>
    )
  }

  const handleToggleSuspend = async (u) => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    const next = !u.is_suspended
    const { error } = await supabase
      .from('profiles')
      .update({ is_suspended: next, suspended_reason: next ? 'Suspended by admin' : null })
      .eq('id', u.id)
    if (error) return toast.error(error.message)
    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action: next ? 'suspend_user' : 'unsuspend_user',
      target_id: u.id,
    })
    toast.success(next ? `Suspended ${u.username}` : `Unsuspended ${u.username}`)
    loadData()
  }

  const handleTogglePro = async (u) => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    const nextTier = u.plan_tier === 'pro' ? 'free' : 'pro'
    const { error } = await supabase
      .from('profiles')
      .update({
        plan_tier: nextTier,
        subscription_status: nextTier === 'pro' ? 'active' : 'inactive',
      })
      .eq('id', u.id)
    if (error) return toast.error(error.message)
    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action: nextTier === 'pro' ? 'grant_pro' : 'revoke_pro',
      target_id: u.id,
    })
    toast.success(`Updated ${u.username} to ${nextTier}`)
    loadData()
  }

  const handleGrantCurrency = async (u, amount) => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    const { error } = await supabase.rpc('admin_grant_orbs', {
      p_target_user_id: u.id,
      p_amount: amount,
      p_reason: 'Admin grant',
    })
    if (error) return toast.error(error.message)
    toast.success(`Granted +${amount} ${currency.name} to ${u.username}`)
    loadData()
  }

  const handleResolveReport = async (rep, status) => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    const { error } = await supabase.from('user_reports').update({ status }).eq('id', rep.id)
    if (error) return toast.error(error.message)
    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action: `report_${status}`,
      target_id: rep.id,
    })
    toast.success(`Report marked ${status}`)
    loadData()
  }

  const handleToggleQuest = async (q) => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    const { error } = await supabase
      .from('daily_quests')
      .update({ is_active: !q.is_active })
      .eq('id', q.id)
    if (error) return toast.error(error.message)
    loadData()
  }

  const handleUpdateShopPrice = async (item, nextPrice) => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    const parsed = Number(nextPrice)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    const { error } = await supabase
      .from('shop_items')
      .update({ orb_price: parsed })
      .eq('id', item.id)
    if (error) return toast.error(error.message)
    toast.success(`Updated ${item.name} price`)
    loadData()
  }

  const handlePublishAnnouncement = async (e) => {
    e.preventDefault()
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    if (!broadcastMsg.trim()) return
    await supabase.from('system_announcements').update({ is_active: false }).eq('is_active', true)
    const { error } = await supabase.from('system_announcements').insert({
      message: broadcastMsg.trim(),
      severity: broadcastSeverity,
      is_active: true,
    })
    if (error) return toast.error(error.message)
    setBroadcastMsg('')
    toast.success('System announcement published')
    loadData()
  }

  const handleClearAnnouncements = async () => {
    if (isDemo) return toast.info('Demo mode: changes are read-only')
    await supabase.from('system_announcements').update({ is_active: false }).eq('is_active', true)
    toast.success('Announcements cleared')
    loadData()
  }

  const filteredUsers = users.filter((u) =>
    !userSearch.trim() ? true : u.username?.toLowerCase().includes(userSearch.toLowerCase())
  )

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
              {brand.name} Admin Console
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Platform KPIs, moderation, economy controls, and broadcasts.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs font-semibold text-[var(--text-bright)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/[0.06] pb-3">
          {[
            { id: 'overview', label: 'KPI Overview', icon: ShieldAlert },
            { id: 'users', label: 'Users & Moderation', icon: Users },
            { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'open').length})`, icon: Flag },
            { id: 'economy', label: `Quests & ${currency.name}`, icon: Award },
            { id: 'broadcast', label: 'Broadcasts', icon: Megaphone },
          ].map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  tab === t.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-bright)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>

        {/* Tab 1: KPI Overview */}
        {tab === 'overview' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Users', value: overview?.total_users ?? 0 },
              { label: 'Active (24h)', value: overview?.active_24h ?? 0 },
              { label: 'Active (7d)', value: overview?.active_7d ?? 0 },
              { label: 'Total Messages', value: overview?.total_messages ?? 0 },
              { label: 'Servers', value: overview?.total_servers ?? 0 },
              { label: 'Open Reports', value: overview?.open_reports ?? 0 },
              { label: 'Pro Subscribers', value: overview?.pro_subscribers ?? 0 },
              { label: `${currency.name} in Circulation`, value: overview?.total_orbs ?? 0 },
            ].map((kpi) => (
              <div key={kpi.label} className="p-4 rounded-lg bg-[var(--bg-surface)] border border-white/[0.08]">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">{kpi.label}</p>
                <p className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-bright)] tabular-nums mt-1">
                  {Number(kpi.value).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Tab 2: Users & Moderation */}
        {tab === 'users' && (
          <div className="space-y-4">
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by username..."
              className="w-full max-w-sm px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
            <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] divide-y divide-white/[0.06]">
              {filteredUsers.map((u) => (
                <div key={u.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[var(--text-bright)]">
                      {u.username}
                      {u.is_admin && <span className="ml-2 px-1.5 py-0.5 rounded bg-[var(--accent)]/20 text-[var(--accent)] text-[10px]">Admin</span>}
                      {u.is_suspended && <span className="ml-2 px-1.5 py-0.5 rounded bg-[var(--danger)]/20 text-[var(--danger)] text-[10px]">Suspended</span>}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      Plan: {u.plan_tier} · {u.orbs_balance ?? 0} {currency.name}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleGrantCurrency(u, 100)}
                      className="px-2.5 py-1 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[var(--text-bright)] font-medium"
                    >
                      +100 {currency.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePro(u)}
                      className="px-2.5 py-1 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[var(--text-bright)] font-medium"
                    >
                      {u.plan_tier === 'pro' ? 'Revoke Pro' : 'Grant Pro'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSuspend(u)}
                      className="px-2.5 py-1 rounded bg-[var(--danger)]/15 hover:bg-[var(--danger)]/25 text-[var(--danger)] font-medium inline-flex items-center gap-1"
                    >
                      <Ban className="h-3 w-3" aria-hidden="true" />
                      <span>{u.is_suspended ? 'Unsuspend' : 'Suspend'}</span>
                    </button>
                  </div>
                </div>
              ))}
              {filteredUsers.length === 0 && (
                <p className="p-6 text-center text-xs text-[var(--text-muted)]">No matching users.</p>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Reports Queue */}
        {tab === 'reports' && (
          <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] divide-y divide-white/[0.06]">
            {reports.map((rep) => (
              <div key={rep.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--text-bright)]">{rep.reason}</p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    Status: {rep.status} · Target: {rep.target_user_id || 'message'}
                  </p>
                </div>
                {rep.status === 'open' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep, 'resolved')}
                      className="px-2.5 py-1 rounded bg-[var(--success)] text-white font-medium inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>Resolve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep, 'dismissed')}
                      className="px-2.5 py-1 rounded bg-white/[0.08] text-[var(--text-normal)] font-medium inline-flex items-center gap-1"
                    >
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            {reports.length === 0 && (
              <p className="p-8 text-center text-xs text-[var(--text-muted)]">No reports in queue.</p>
            )}
          </div>
        )}

        {/* Tab 4: No-Code Quests & Shop Manager */}
        {tab === 'economy' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-bright)]">Daily Quests</h2>
              <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] divide-y divide-white/[0.06]">
                {quests.map((q) => (
                  <div key={q.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[var(--text-bright)]">{q.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">+{q.orb_reward} {currency.name}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleQuest(q)}
                      className={`px-2.5 py-1 rounded font-semibold ${
                        q.is_active ? 'bg-[var(--success)]/20 text-[var(--success)]' : 'bg-white/[0.06] text-[var(--text-muted)]'
                      }`}
                    >
                      {q.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-bright)]">Shop Items</h2>
              <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] divide-y divide-white/[0.06] max-h-96 overflow-y-auto">
                {shopItems.map((item) => (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[var(--text-bright)]">{item.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)] capitalize">{item.category.replace('_', ' ')}</p>
                    </div>
                    <input
                      type="number"
                      defaultValue={item.orb_price}
                      onBlur={(e) => handleUpdateShopPrice(item, e.target.value)}
                      className="w-20 px-2 py-1 rounded bg-[var(--bg-base)] border border-white/[0.08] text-right font-mono tabular-nums text-[var(--text-bright)]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: System Broadcast */}
        {tab === 'broadcast' && (
          <div className="space-y-4 max-w-xl">
            <form onSubmit={handlePublishAnnouncement} className="p-4 rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-bright)]">Publish Announcement</h2>
              <input
                type="text"
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                placeholder="Scheduled maintenance at 02:00 UTC..."
                className="w-full px-3 py-2 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)]"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={broadcastSeverity}
                  onChange={(e) => setBroadcastSeverity(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-[var(--bg-base)] border border-white/[0.08] text-xs text-[var(--text-bright)]"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearAnnouncements}
                    className="px-3 py-1.5 rounded-md bg-white/[0.08] text-xs font-medium text-[var(--text-normal)]"
                  >
                    Clear active
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] text-white text-xs font-semibold"
                  >
                    Publish
                  </button>
                </div>
              </div>
            </form>

            {announcements.length > 0 && (
              <div className="rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] divide-y divide-white/[0.06]">
                {announcements.map((a) => (
                  <div key={a.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[var(--text-bright)]">{a.message}</span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {a.is_active ? 'LIVE' : 'ARCHIVED'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
