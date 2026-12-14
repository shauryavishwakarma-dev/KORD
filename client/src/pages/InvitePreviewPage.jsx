import { useEffect, useState } from 'react'
import { Users, Loader2, AlertCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { brand } from '../config/brand'
import KordLogo from '../components/KordLogo'

export default function InvitePreviewPage({ code, onGoHome }) {
  const { session } = useAuth()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [invite, setInvite] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    supabase
      .rpc('get_invite_preview', { p_code: code })
      .then(({ data, error: rpcErr }) => {
        if (!active) return
        if (rpcErr || !data) {
          setError('Invite link not found or invalid.')
        } else {
          setInvite(data)
        }
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [code])

  const handleAccept = async () => {
    if (!invite || invite.expired) return
    if (!session) {
      sessionStorage.setItem('kord_pending_invite', code)
      onGoHome()
      return
    }
    setJoining(true)
    try {
      const { error: joinErr } = await supabase.rpc('accept_server_invite', { p_code: code })
      if (joinErr) throw joinErr
      toast.success(`Joined ${invite.name}`)
      onGoHome()
    } catch (err) {
      toast.error(err?.message || 'Could not accept invite')
    } finally {
      setJoining(false)
    }
  }

  return (
    <main
      id="main-content"
      className="min-h-[100dvh] w-full bg-[var(--bg-base)] text-[var(--text-normal)] flex items-center justify-center p-6"
    >
      <div className="w-full max-w-md rounded-xl bg-[var(--bg-surface)] border border-white/[0.08] p-7 space-y-5 text-center">
        <div className="flex justify-center">
          <KordLogo size={34} showWordmark />
        </div>

        {loading ? (
          <div className="py-8 flex flex-col items-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Loading server invite...</span>
          </div>
        ) : error || !invite ? (
          <div className="space-y-3 py-4">
            <AlertCircle className="h-8 w-8 text-[var(--danger)] mx-auto" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-[var(--text-bright)]">Invalid Invite</h1>
            <p className="text-xs text-[var(--text-muted)]">{error}</p>
            <button
              type="button"
              onClick={onGoHome}
              className="w-full py-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
            >
              Return to {brand.name}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-3">
              <div className="h-16 w-16 rounded-xl bg-[var(--bg-base)] border border-white/[0.08] overflow-hidden flex items-center justify-center text-lg font-semibold text-[var(--text-bright)]">
                {invite.icon ? (
                  <img src={invite.icon} alt={invite.name} className="h-full w-full object-cover" />
                ) : (
                  (invite.name || 'S').slice(0, 2).toUpperCase()
                )}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  You&apos;ve been invited to join
                </p>
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)] mt-1">
                  {invite.name}
                </h1>
                {invite.description && (
                  <p className="text-xs text-[var(--text-muted)] mt-1">{invite.description}</p>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-base)] border border-white/[0.06] text-xs tabular-nums text-[var(--text-normal)]">
                <Users className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                <span>{invite.member_count ?? 1} Members</span>
              </span>
            </div>

            {invite.expired ? (
              <div className="space-y-3">
                <p className="text-xs text-[var(--danger)] font-medium">
                  This invite link has expired or reached its usage limit.
                </p>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="w-full py-2.5 rounded-md bg-white/[0.08] text-[var(--text-bright)] text-xs font-semibold"
                >
                  Return to {brand.name}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={joining}
                onClick={handleAccept}
                className="w-full py-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {joining ? 'Joining...' : session ? 'Accept Invite' : `Sign in to Join ${invite.name}`}
              </button>
            )}
          </>
        )}
      </div>
    </main>
  )
}
