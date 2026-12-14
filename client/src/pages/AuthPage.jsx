import { useEffect, useMemo, useState } from 'react'
import { m, AnimatePresence } from 'framer-motion'
import {
  Loader2,
  ArrowRight,
  User,
  Mail,
  Lock,
  Lightbulb,
  Hash,
  Phone,
  ShieldCheck,
  Laptop,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import InteractiveLamp from '../components/InteractiveLamp'
import KordLogo from '../components/KordLogo'
import PrivacyPolicyModal from '../components/PrivacyPolicyModal'

function getPasswordStrength(pw) {
  if (!pw) return 0
  let score = 0
  if (pw.length >= 6) score += 1
  if (pw.length >= 10) score += 1
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1
  if (/[^A-Za-z0-9]/.test(pw)) score += 1
  return score
}

export default function AuthPage() {
  const { signIn, signUp, resetPasswordForEmail, signInWithOAuth } = useAuth()
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLampOn, setIsLampOn] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [error, setError] = useState(() => {
    if (typeof window === 'undefined') return ''
    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    return params.get('error_description') || hashParams.get('error_description') || ''
  })
  const [errorKey, setErrorKey] = useState(0)
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [oauthBusy, setOauthBusy] = useState('')

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  const handleForgotPassword = async () => {
    setError('')
    setNotice('')
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Enter your email address first, then click Forgot password.')
      setErrorKey((k) => k + 1)
      return
    }
    try {
      await resetPasswordForEmail(trimmed)
      setNotice('Password reset link sent! Check your email inbox.')
    } catch (err) {
      setError(err?.message || 'Could not send password reset email.')
      setErrorKey((k) => k + 1)
    }
  }

  const handleOAuth = async (provider) => {
    setError('')
    setNotice('')
    setOauthBusy(provider)
    try {
      await signInWithOAuth(provider)
    } catch (err) {
      setError(err?.message || `Could not sign in with ${provider}.`)
      setErrorKey((k) => k + 1)
      setOauthBusy('')
    }
  }

  const pwStrength = useMemo(() => getPasswordStrength(password), [password])

  const handleCardMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)

    try {
      if (mode === 'signup') {
        const trimmedUsername = username.trim()
        if (!trimmedUsername) {
          setError('Username is required.')
          setErrorKey((k) => k + 1)
          setSubmitting(false)
          return
        }
        const data = await signUp({
          email: email.trim(),
          password,
          username: trimmedUsername,
        })
        if (data?.user && !data?.session) {
          setNotice(
            'Account created! Please check your email to confirm your address before signing in.'
          )
          setMode('signin')
        }
      } else {
        await signIn({
          email: email.trim(),
          password,
        })
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.')
      setErrorKey((k) => k + 1)
    } finally {
      setSubmitting(false)
    }
  }

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setNotice('')
  }

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg-base)] text-[var(--text-primary)] flex items-center justify-center px-4 py-6 overflow-y-auto overflow-x-hidden relative">
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        {/* Product Overview / Landing Preview */}
        <div className="space-y-5 text-center lg:text-left order-2 lg:order-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-white/[0.06] text-[11px] font-medium text-[var(--text-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
            <span>Real-time Chat · Voice · Video · Servers</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
            DMs, servers, and live calls in one workspace.
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto lg:mx-0 leading-relaxed">
            Direct messages, community channels, threaded discussions, polls, and WebRTC voice/video huddles on web and desktop.
          </p>

          <div className="flex flex-wrap justify-center lg:justify-start gap-2 max-w-lg mx-auto lg:mx-0">
            {[
              { icon: Hash, label: 'Community Servers & Roles', color: 'text-[var(--accent)]' },
              { icon: Lightbulb, label: 'Threaded Channels & Polls', color: 'text-[var(--warning)]' },
              { icon: Phone, label: 'WebRTC Voice/Video Huddles', color: 'text-[var(--success)]' },
              { icon: ShieldCheck, label: 'Stories & Bookmarks', color: 'text-[var(--text-link)]' },
              { icon: Laptop, label: 'Desktop & Android Apps', color: 'text-[var(--text-normal)]' },
            ].map((pill) => {
              const PillIcon = pill.icon
              return (
                <span
                  key={pill.label}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-white/[0.06] text-[11px] font-medium text-[var(--text-normal)]"
                >
                  <PillIcon className={`h-3.5 w-3.5 ${pill.color}`} aria-hidden="true" />
                  <span>{pill.label}</span>
                </span>
              )
            })}
          </div>

          {/* Static/CSS-only Workspace Preview Mockup */}
          <div
            aria-hidden="true"
            className="hidden sm:block max-w-lg mx-auto lg:mx-0 rounded-lg bg-[var(--bg-surface)] border border-white/[0.08] shadow-xl overflow-hidden text-left"
          >
            <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-dock)] border-b border-white/[0.06]">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--danger)]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--warning)]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--success)]/80" />
              </div>
              <span className="text-[10px] font-mono text-[var(--text-muted)]">kord-chat.vercel.app</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--success)]/15 text-[var(--success)] text-[10px] font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                Huddle Live
              </span>
            </div>
            <div className="grid grid-cols-[44px_124px_1fr] h-44">
              {/* Server Rail */}
              <div className="bg-[var(--bg-base)] border-r border-white/[0.06] py-2.5 flex flex-col items-center gap-2">
                <div className="h-7 w-7 rounded-[8px] bg-[var(--accent)] text-white text-[11px] font-bold flex items-center justify-center">K</div>
                <div className="h-7 w-7 rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[10px] font-semibold flex items-center justify-center">DX</div>
                <div className="h-7 w-7 rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[10px] font-semibold flex items-center justify-center">AI</div>
              </div>
              {/* Channel Sidebar */}
              <div className="bg-[var(--bg-dock)] border-r border-white/[0.06] p-2 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">Engineering</p>
                <div className="px-2 py-1 rounded bg-[var(--bg-row-active)] text-[var(--text-bright)] text-[11px] font-medium flex items-center gap-1">
                  <Hash className="h-3 w-3 text-[var(--accent)]" />
                  <span>releases</span>
                </div>
                <div className="px-2 py-1 rounded text-[var(--text-muted)] text-[11px] flex items-center gap-1">
                  <Hash className="h-3 w-3" />
                  <span>design-qa</span>
                </div>
                <div className="mt-2 px-2 py-1 rounded bg-[var(--success)]/10 border border-[var(--success)]/25 text-[var(--success)] text-[10px] font-medium flex items-center justify-between">
                  <span>Voice Lounge</span>
                  <span className="tabular-nums">3</span>
                </div>
              </div>
              {/* Sample Messages */}
              <div className="bg-[var(--bg-canvas)] p-2.5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="h-5 w-5 rounded-full bg-[var(--accent)]/25 text-[var(--accent)] text-[9px] font-bold flex items-center justify-center shrink-0">AR</span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-[var(--text-bright)]">aria <span className="text-[9px] font-normal tabular-nums text-[var(--text-muted)]">10:42 AM</span></p>
                      <p className="text-[11px] text-[var(--text-normal)] truncate">Deploy finished: TURN relay checks passed.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="h-5 w-5 rounded-full bg-[var(--success)]/20 text-[var(--success)] text-[9px] font-bold flex items-center justify-center shrink-0">MK</span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-[var(--text-bright)]">mika <span className="text-[9px] font-normal tabular-nums text-[var(--text-muted)]">10:43 AM</span></p>
                      <p className="text-[11px] text-[var(--text-normal)] truncate">Joining the huddle now.</p>
                    </div>
                  </div>
                </div>
                <div className="px-2.5 py-1.5 rounded-[4px] bg-[var(--surface-input)] border border-white/[0.06] text-[10px] text-[var(--text-muted)]">
                  Message #releases
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lamp + Centered Auth Card */}
        <div className="flex flex-col items-center order-1 lg:order-2">
          <InteractiveLamp isOn={isLampOn} onToggle={() => setIsLampOn((on) => !on)} />

          <m.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            onMouseMove={handleCardMouseMove}
            className={`spotlight-card relative z-10 w-full max-w-md bg-[var(--bg-surface)] rounded-xl p-5 sm:p-7 transition-colors duration-150 ${
              isLampOn
                ? 'border border-white/25 border-t-white/40 shadow-[inset_0_1px_0_rgba(255,247,230,0.18),0_20px_50px_rgba(0,0,0,0.5)]'
                : 'border border-white/[0.06] shadow-[0_20px_50px_rgba(0,0,0,0.45)]'
            }`}
          >
        {/* Top rim light when top-down lamp beam hits the card */}
        {isLampOn && (
          <div className="pointer-events-none absolute -top-px inset-x-10 h-px bg-gradient-to-r from-transparent via-[#fff7e6]/80 to-transparent" />
        )}

        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <KordLogo size={38} showWordmark />
          <p className="text-[11px] text-[var(--text-muted)]">
            {isLampOn ? 'Password visible' : 'Pull cord to reveal'}
          </p>
        </div>

        {/* Segmented Control */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--bg-base)] border border-white/[0.06] rounded-lg mb-5">
          {[
            { id: 'signin', label: 'Sign In' },
            { id: 'signup', label: 'Create Account' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchMode(tab.id)}
              className={`relative py-2 text-xs font-medium rounded-md transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
                mode === tab.id
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'text-[var(--text-normal)] hover:text-white'
              }`}
            >
              <span className="relative z-10">{tab.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <m.div
              key={`err-${errorKey}`}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-950/40 border border-red-900/60 text-red-300 text-xs leading-relaxed"
            >
              {error}
            </m.div>
          )}
          {notice && (
            <m.div
              key="notice"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-zinc-200 text-xs leading-relaxed"
            >
              {notice}
            </m.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AnimatePresence initial={false}>
            {mode === 'signup' && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required={mode === 'signup'}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="alex_dev"
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[var(--bg-base)] border border-white/[0.08] rounded-md text-sm text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)] transition-colors duration-150"
                  />
                </div>
              </m.div>
            )}
          </AnimatePresence>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full pl-10 pr-3.5 py-2.5 bg-[var(--bg-base)] border border-white/[0.08] rounded-md text-sm text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] focus:border-[var(--accent)] transition-colors duration-150"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock
                className={`h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none transition-colors ${
                  isLampOn ? 'text-[#fff7e6]' : 'text-zinc-500'
                }`}
              />
              <input
                type={isLampOn ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className={`w-full pl-10 pr-10 py-2.5 rounded-md text-sm text-[var(--text-bright)] placeholder-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] transition-colors duration-150 ${
                  isLampOn
                    ? 'bg-[var(--bg-dock)] border border-white/35 shadow-[inset_0_0_24px_rgba(255,247,230,0.08)]'
                    : 'bg-[var(--bg-base)] border border-white/[0.08] focus:border-[var(--accent)]'
                }`}
              />
              <span
                title={isLampOn ? 'Lamp is ON (password visible)' : 'Lamp is OFF (password hidden)'}
                className={`absolute right-3 top-1/2 -translate-y-1/2 z-10 transition-colors ${
                  isLampOn ? 'text-[#fff7e6]' : 'text-zinc-600'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
              </span>
            </div>

            {mode === 'signin' && (
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[11px] font-medium text-[var(--accent)] hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {mode === 'signup' && password.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5">
                {[1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      pwStrength >= level ? 'bg-[var(--accent)]' : 'bg-white/[0.08]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 py-2.5 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white font-medium text-sm rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{mode === 'signup' ? 'Creating account...' : 'Signing in...'}</span>
              </>
            ) : (
              <>
                <span>{mode === 'signup' ? 'Create Account' : 'Sign In'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/[0.06]" />
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">or</span>
          <div className="h-px flex-1 bg-white/[0.06]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={Boolean(oauthBusy)}
            onClick={() => handleOAuth('google')}
            className="w-full py-2.5 px-3 rounded-md bg-[var(--bg-base)] hover:bg-[var(--surface-input)] active:opacity-90 border border-white/[0.08] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 transition-colors duration-150 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.41-.19-2.04H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.7 0 4.96-.9 6.62-2.44l-3.3-2.56c-.9.6-2.06.96-3.32.96-2.55 0-4.71-1.72-5.48-4.04H3.11v2.64A9.99 9.99 0 0 0 12 22z"
              />
              <path
                fill="#4A90E2"
                d="M6.52 13.92A5.98 5.98 0 0 1 6.2 12c0-.66.11-1.31.32-1.92V7.44H3.11A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.11 4.56l3.41-2.64z"
              />
              <path
                fill="#FBBC05"
                d="M12 6.04c1.47 0 2.79.5 3.83 1.49l2.87-2.87C16.95 3.03 14.7 2 12 2a9.99 9.99 0 0 0-8.89 5.44l3.41 2.64c.77-2.32 2.93-4.04 5.48-4.04z"
              />
            </svg>
            <span>{oauthBusy === 'google' ? 'Redirecting...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(oauthBusy)}
            onClick={() => handleOAuth('github')}
            className="w-full py-2.5 px-3 rounded-md bg-[var(--bg-base)] hover:bg-[var(--surface-input)] active:opacity-90 border border-white/[0.08] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 transition-colors duration-150 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span>{oauthBusy === 'github' ? 'Redirecting...' : 'Continue with GitHub'}</span>
          </button>
        </div>
      </m.div>
          <p className="mt-3 text-[11px] text-[var(--text-muted)] text-center">
            By continuing, you agree to Kord&apos;s{' '}
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="text-[var(--text-normal)] hover:text-white underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      </div>
      <PrivacyPolicyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  )
}
