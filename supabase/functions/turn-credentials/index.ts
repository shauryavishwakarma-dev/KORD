import { createClient } from 'npm:@supabase/supabase-js@2'

const DEFAULT_ORIGINS = ['https://kord-chat.vercel.app', 'http://localhost:5173']

function getAllowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGIN')
  if (!raw) return DEFAULT_ORIGINS
  const parsed = raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  return parsed.length > 0 ? parsed : DEFAULT_ORIGINS
}

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || ''
  const allowed = getAllowedOrigins()
  const matchedOrigin = allowed.includes(origin) ? origin : allowed[0]
  return {
    'Access-Control-Allow-Origin': matchedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

Deno.serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req)

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  const authHeader = req.headers.get('Authorization') || ''
  const token = authHeader.replace(/^Bearer\s+/i, '').trim()
  if (!token) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const cfTokenId = Deno.env.get('CLOUDFLARE_TURN_TOKEN_ID')
  const cfApiToken = Deno.env.get('CLOUDFLARE_TURN_API_TOKEN')
  const meteredApp = Deno.env.get('METERED_APP_NAME')
  const meteredKey = Deno.env.get('METERED_API_KEY')
  const ttl = 3600

  try {
    if (cfTokenId && cfApiToken) {
      const res = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${cfTokenId}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfApiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ttl }),
        }
      )
      if (!res.ok) {
        throw new Error(`Cloudflare TURN API error: ${res.status}`)
      }
      const data = await res.json()
      return new Response(
        JSON.stringify({ iceServers: data.iceServers || [], ttl }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    if (meteredApp && meteredKey) {
      const res = await fetch(
        `https://${meteredApp}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredKey)}`
      )
      if (!res.ok) {
        throw new Error(`Metered TURN API error: ${res.status}`)
      }
      const iceServers = await res.json()
      return new Response(
        JSON.stringify({ iceServers: Array.isArray(iceServers) ? iceServers : [], ttl }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    return new Response(
      JSON.stringify({ error: 'TURN provider not configured on server' }),
      {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message || 'Failed to fetch TURN credentials' }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
