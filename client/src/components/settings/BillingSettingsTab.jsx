import { useState } from 'react'
import { Check, CreditCard, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { brand, currency } from '../../config/brand'
import { isProUser } from '../../lib/pro'
import OrbIcon from '../icons/OrbIcon'

const PRO_BENEFITS = [
  'Larger file and media uploads (up to 100 MB)',
  'Custom animated profile banners & priority HD huddles',
  `500 monthly ${currency.name} stipend`,
  'Pro supporter badge on your profile',
]

export default function BillingSettingsTab({ profile, isDemo = false }) {
  const { refreshProfile } = useAuth()
  const { toast } = useToast()
  const [provider, setProvider] = useState('stripe')
  const [busySku, setBusySku] = useState(null)
  const [claimingStipend, setClaimingStipend] = useState(false)

  const planTier = profile?.plan_tier || 'free'
  const isPro = isProUser(profile)

  const lastStipendMs = profile?.last_stipend_at ? new Date(profile.last_stipend_at).getTime() : 0
  const canClaimStipend = isPro && (!lastStipendMs || Date.now() - lastStipendMs > 30 * 86400 * 1000)

  const handleClaimStipend = async () => {
    if (isDemo) {
      toast.info(`Preview Mode: Pro accounts receive +500 ${currency.name} every 30 days.`)
      return
    }
    setClaimingStipend(true)
    try {
      const { data, error } = await supabase.rpc('claim_pro_monthly_stipend')
      if (error) throw error
      await refreshProfile?.()
      toast.success(`Claimed +${data?.amount ?? 500} monthly ${currency.name}`)
    } catch (err) {
      toast.error(err?.message || 'Could not claim monthly stipend')
    } finally {
      setClaimingStipend(false)
    }
  }

  const handleCheckout = async (sku) => {
    if (isDemo) {
      toast.info('Preview Mode: Sign up and configure billing keys in .env to enable live checkout.')
      return
    }
    setBusySku(sku)
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { sku, provider, returnUrl: window.location.origin },
      })
      if (error) throw error
      if (!data?.configured) {
        toast.info('Configure Stripe or Razorpay billing keys in Supabase secrets / .env to enable live checkout.')
        return
      }
      if (data.url) {
        window.location.href = data.url
      } else if (data.order?.id) {
        toast.success(`Razorpay order ${data.order.id} created`)
      }
    } catch (err) {
      toast.error(err?.message || 'Configure billing keys in .env to enable checkout')
    } finally {
      setBusySku(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-bright)]">
            Billing &amp; Pro
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Manage your {brand.name} membership and {currency.name} balance.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--bg-base)] border border-white/[0.08]">
          {[
            { id: 'stripe', label: 'Stripe (USD)' },
            { id: 'razorpay', label: 'Razorpay (INR)' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setProvider(p.id)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                provider === p.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-bright)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Current Plan Status */}
      <div className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Current Plan
          </p>
          <p className="text-base font-semibold text-[var(--text-bright)] capitalize">
            {planTier} {isPro ? 'Active' : 'Tier'}
          </p>
          {profile?.plan_expires_at && isPro && (
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              Renews {new Date(profile.plan_expires_at).toLocaleDateString()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isPro && (
            <button
              type="button"
              disabled={!canClaimStipend || claimingStipend}
              onClick={handleClaimStipend}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                canClaimStipend
                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  : 'bg-[var(--bg-surface)] border border-white/[0.08] text-[var(--text-muted)] cursor-not-allowed'
              }`}
            >
              <OrbIcon className="w-3.5 h-3.5" />
              <span>{claimingStipend ? 'Claiming...' : canClaimStipend ? `Claim +500 Monthly ${currency.name}` : 'Monthly Stipend Claimed'}</span>
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-white/[0.08] text-xs font-semibold tabular-nums text-[var(--text-bright)]">
            <OrbIcon className="w-4 h-4" />
            <span>{profile?.orbs_balance ?? 0} {currency.name}</span>
          </div>
        </div>
      </div>

      {/* Pro Tier Card */}
      <div className="p-5 rounded-lg bg-[var(--bg-base)] border border-white/[0.08] space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{brand.name} Pro</span>
            </div>
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-[var(--text-bright)] mt-1">
              Unlock higher limits &amp; monthly {currency.name}
            </h3>
          </div>
          <div className="text-right tabular-nums">
            <p className="text-lg font-semibold text-[var(--text-bright)]">
              {provider === 'razorpay' ? '₹749' : '$9'}
              <span className="text-xs font-normal text-[var(--text-muted)]">/mo</span>
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              or {provider === 'razorpay' ? '₹6,499/yr' : '$79/yr'}
            </p>
          </div>
        </div>

        <ul className="space-y-2">
          {PRO_BENEFITS.map((b) => (
            <li key={b} className="flex items-center gap-2 text-xs text-[var(--text-normal)]">
              <Check className="h-3.5 w-3.5 text-[var(--success)] shrink-0" aria-hidden="true" />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={busySku !== null}
            onClick={() => handleCheckout('pro_monthly')}
            className="py-2 px-3 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:opacity-90 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busySku === 'pro_monthly' ? 'Opening...' : 'Subscribe Monthly'}</span>
          </button>
          <button
            type="button"
            disabled={busySku !== null}
            onClick={() => handleCheckout('pro_yearly')}
            className="py-2 px-3 rounded-md bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.08] text-[var(--text-bright)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <span>{busySku === 'pro_yearly' ? 'Opening...' : 'Subscribe Yearly (Save 27%)'}</span>
          </button>
        </div>
      </div>

      {/* Currency Top-Up Packs */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {currency.name} Packs
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { sku: 'orbs_500', amount: 500, usd: '$4.99', inr: '₹399' },
            { sku: 'orbs_1500', amount: 1500, usd: '$11.99', inr: '₹999' },
          ].map((pack) => (
            <div
              key={pack.sku}
              className="p-4 rounded-lg bg-[var(--bg-base)] border border-white/[0.08] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <OrbIcon className="w-5 h-5" />
                <div>
                  <p className="text-sm font-semibold tabular-nums text-[var(--text-bright)]">
                    {pack.amount.toLocaleString()} {currency.name}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                    {provider === 'razorpay' ? pack.inr : pack.usd}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busySku !== null}
                onClick={() => handleCheckout(pack.sku)}
                className="px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.08] text-xs font-semibold text-[var(--text-bright)] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {busySku === pack.sku ? '...' : 'Buy'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
