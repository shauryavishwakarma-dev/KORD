import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

async function verifyHmacSha256Hex(secret: string, payload: string, expectedHex: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return hex.toLowerCase() === expectedHex.toLowerCase()
}

async function verifyStripeSignature(secret: string, rawBody: string, header: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')))
  if (!parts.t || !parts.v1) return false
  return verifyHmacSha256Hex(secret, `${parts.t}.${rawBody}`, parts.v1)
}

Deno.serve(async (req) => {
  try {
    const rawBody = await req.text()
    const stripeSig = req.headers.get('stripe-signature')
    const razorpaySig = req.headers.get('x-razorpay-signature')

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceRoleKey)

    if (stripeSig) {
      const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
      if (!secret || !(await verifyStripeSignature(secret, rawBody, stripeSig))) {
        return new Response('Invalid Stripe signature', { status: 400 })
      }

      const event = JSON.parse(rawBody)
      if (event.type === 'checkout.session.completed') {
        const session = event.data?.object || {}
        const userId = session.metadata?.user_id || session.client_reference_id
        const sku = session.metadata?.sku || ''
        const orbs = Number(session.metadata?.orbs || 0)

        if (userId) {
          if (orbs > 0) {
            const { data: prof } = await admin.from('profiles').select('orbs_balance').eq('id', userId).single()
            const nextBal = (prof?.orbs_balance || 0) + orbs
            await admin.from('profiles').update({ orbs_balance: nextBal }).eq('id', userId)
            await admin.from('orb_transactions').insert({
              user_id: userId,
              amount: orbs,
              reason: `Purchased ${sku}`,
              ref_id: session.id,
            })
          } else {
            const days = sku.includes('yearly') ? 365 : 30
            const expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString()
            await admin
              .from('profiles')
              .update({
                plan_tier: 'pro',
                subscription_status: 'active',
                billing_customer_id: session.customer || null,
                plan_expires_at: expiresAt,
              })
              .eq('id', userId)
          }
        }
      }
      return new Response(JSON.stringify({ received: true }), { status: 200 })
    }

    if (razorpaySig) {
      const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')
      if (!secret || !(await verifyHmacSha256Hex(secret, rawBody, razorpaySig))) {
        return new Response('Invalid Razorpay signature', { status: 400 })
      }

      const event = JSON.parse(rawBody)
      if (event.event === 'payment.captured') {
        const payment = event.payload?.payment?.entity || {}
        const notes = payment.notes || {}
        const userId = notes.user_id
        const sku = notes.sku || ''
        const orbs = Number(notes.orbs || 0)
        if (userId) {
          if (orbs > 0) {
            const { data: prof } = await admin.from('profiles').select('orbs_balance').eq('id', userId).single()
            await admin.from('profiles').update({ orbs_balance: (prof?.orbs_balance || 0) + orbs }).eq('id', userId)
            await admin.from('orb_transactions').insert({
              user_id: userId,
              amount: orbs,
              reason: `Purchased ${sku}`,
              ref_id: payment.id,
            })
          } else {
            const days = sku.includes('yearly') ? 365 : 30
            await admin
              .from('profiles')
              .update({
                plan_tier: 'pro',
                subscription_status: 'active',
                billing_customer_id: payment.id || null,
                plan_expires_at: new Date(Date.now() + days * 86400 * 1000).toISOString(),
              })
              .eq('id', userId)
          }
        }
      }
      return new Response(JSON.stringify({ received: true }), { status: 200 })
    }

    return new Response('Missing webhook signature', { status: 400 })
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || 'Webhook error' }), { status: 500 })
  }
})
