import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGIN') || 'https://kord-chat.vercel.app,http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || ''
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0] || ''
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}

const PRICE_MAP: Record<string, { usdCents: number; inrPaise: number; label: string; mode: 'subscription' | 'payment'; orbs?: number; interval?: 'month' | 'year' }> = {
  pro_monthly: { usdCents: 900, inrPaise: 74900, label: 'Pro Membership (Monthly)', mode: 'subscription', interval: 'month' },
  pro_yearly: { usdCents: 7900, inrPaise: 649900, label: 'Pro Membership (Yearly)', mode: 'subscription', interval: 'year' },
  orbs_500: { usdCents: 499, inrPaise: 39900, label: '500 Orbs Pack', mode: 'payment', orbs: 500 },
  orbs_1500: { usdCents: 1199, inrPaise: 99900, label: '1,500 Orbs Pack', mode: 'payment', orbs: 1500 },
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: userErr } = await supabase.auth.getUser()
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await req.json()
    const sku = String(body?.sku || 'pro_monthly')
    const provider = String(body?.provider || 'stripe') // 'stripe' | 'razorpay'
    const returnUrl = String(body?.returnUrl || ALLOWED_ORIGINS[0] || 'https://kord-chat.vercel.app')
    const item = PRICE_MAP[sku]
    if (!item) {
      return new Response(JSON.stringify({ error: 'Invalid SKU' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (provider === 'razorpay') {
      const keyId = Deno.env.get('RAZORPAY_KEY_ID')
      const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')
      if (!keyId || !keySecret) {
        return new Response(JSON.stringify({ configured: false, error: 'Razorpay keys not configured' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const auth = btoa(`${keyId}:${keySecret}`)
      const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: item.inrPaise,
          currency: 'INR',
          receipt: `kord_${sku}_${Date.now()}`,
          notes: { user_id: user.id, sku, orbs: item.orbs || 0 },
        }),
      })
      const order = await orderRes.json()
      return new Response(JSON.stringify({ configured: true, provider: 'razorpay', keyId, order }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Default: Stripe Checkout
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    if (!stripeKey) {
      return new Response(JSON.stringify({ configured: false, error: 'Stripe secret key not configured' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const params = new URLSearchParams()
    params.set('mode', item.mode)
    params.set('success_url', `${returnUrl}?checkout=success&sku=${sku}`)
    params.set('cancel_url', `${returnUrl}?checkout=cancelled`)
    params.set('client_reference_id', user.id)
    params.set('metadata[user_id]', user.id)
    params.set('metadata[sku]', sku)
    if (item.orbs) params.set('metadata[orbs]', String(item.orbs))
    params.set('line_items[0][quantity]', '1')
    params.set('line_items[0][price_data][currency]', 'usd')
    params.set('line_items[0][price_data][unit_amount]', String(item.usdCents))
    params.set('line_items[0][price_data][product_data][name]', item.label)
    if (item.mode === 'subscription' && item.interval) {
      params.set('line_items[0][price_data][recurring][interval]', item.interval)
    }

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    })
    const session = await stripeRes.json()
    if (!stripeRes.ok) {
      return new Response(JSON.stringify({ error: session?.error?.message || 'Stripe error' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ configured: true, provider: 'stripe', url: session.url, sessionId: session.id }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
