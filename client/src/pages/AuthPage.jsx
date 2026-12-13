import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Loader2,
  ArrowRight,
  User,
  Mail,
  Lock,
  Lightbulb,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import InteractiveLamp from '../components/InteractiveLamp'
import KordLogo from '../components/KordLogo'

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
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLampOn, setIsLampOn] = useState(false)
  const [error, setError] = useState('')
  const [errorKey, setErrorKey] = useState(0)
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
    <div className="min-h-screen w-full bg-gradient-to-b from-[#1E1F22] to-[#141622] text-[#F2F3F5] flex flex-col items-center justify-center p-4 overflow-hidden relative">
      {/* Subtle Radial Blurple Ambient Glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[#5865F2]/15 blur-3xl" />

      {/* Top-Down Hanging Pendant Lamp + Right-Side Pull String */}
      <InteractiveLamp isOn={isLampOn} onToggle={() => setIsLampOn((on) => !on)} />

      {/* Centered Auth Card */}
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onMouseMove={handleCardMouseMove}
        className={`spotlight-card relative z-10 w-full max-w-md bg-[#2B2D31]/95 backdrop-blur-xl rounded-2xl p-7 transition-all duration-300 ${
          isLampOn
            ? 'border border-white/25 border-t-white/45 shadow-[inset_0_1px_0_rgba(255,247,230,0.22),0_24px_70px_rgba(0,0,0,0.65)]'
            : 'border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_60px_rgba(0,0,0,0.65)]'
        }`}
      >
        {/* Top rim light when top-down lamp beam hits the card */}
        {isLampOn && (
          <div className="pointer-events-none absolute -top-px inset-x-10 h-px bg-gradient-to-r from-transparent via-[#fff7e6]/80 to-transparent" />
        )}

        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <KordLogo size={38} showWordmark />
          <p className="text-[11px] text-zinc-500">
            {isLampOn ? 'Password visible' : 'Pull cord to reveal'}
          </p>
        </div>

        {/* Segmented Control */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#1E1F22] border border-white/[0.06] rounded-xl mb-5">
          {[
            { id: 'signin', label: 'Sign In' },
            { id: 'signup', label: 'Create Account' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchMode(tab.id)}
              className={`relative py-2 text-xs font-medium rounded-lg transition-colors ${
                mode === tab.id ? 'text-white' : 'text-[#B5BAC1] hover:text-white'
              }`}
            >
              {mode === tab.id && (
                <motion.span
                  layoutId="auth-tab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 bg-[#5865F2] rounded-lg shadow-sm"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key={`err-${errorKey}`}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-950/40 border border-red-900/60 text-red-300 text-xs leading-relaxed"
            >
              {error}
            </motion.div>
          )}
          {notice && (
            <motion.div
              key="notice"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-zinc-200 text-xs leading-relaxed"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AnimatePresence initial={false}>
            {mode === 'signup' && (
              <motion.div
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
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[#1E1F22] border border-white/[0.08] rounded-xl text-sm text-[#F2F3F5] placeholder-[#80848E] focus:outline-none focus:border-[#5865F2] transition-colors"
                  />
                </div>
              </motion.div>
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
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#09090c] border border-white/[0.08] rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-white/30 transition-colors"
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
                className={`w-full pl-10 pr-10 py-2.5 rounded-xl text-sm text-[#F2F3F5] placeholder-[#80848E] focus:outline-none transition-all duration-300 ${
                  isLampOn
                    ? 'bg-[#232428] border border-white/35 shadow-[inset_0_0_24px_rgba(255,247,230,0.08)]'
                    : 'bg-[#1E1F22] border border-white/[0.08] focus:border-[#5865F2]'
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

            {mode === 'signup' && password.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5">
                {[1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      pwStrength >= level ? 'bg-[#5865F2]' : 'bg-white/[0.08]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <motion.button
            type="submit"
            disabled={submitting}
            whileTap={{ scale: 0.98 }}
            className="w-full mt-2 py-2.5 px-4 bg-[#5865F2] hover:bg-[#4752C4] active:bg-[#3C45A5] text-white font-medium text-sm rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 shadow-sm"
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
          </motion.button>
        </form>
      </motion.div>
    </div>
  )
}
