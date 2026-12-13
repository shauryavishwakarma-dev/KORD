import { createClient } from '@supabase/supabase-js'

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://tibabwkhlcmlrfarkqem.supabase.co'
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRpYmFid2tobGNtbHJmYXJrcWVtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjYzNjksImV4cCI6MjExMjc0MjM2OX0.tYZGU1rUznQ7HtmEaGFZtWMOCRe8thbB637zCMWa3kY'

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null
