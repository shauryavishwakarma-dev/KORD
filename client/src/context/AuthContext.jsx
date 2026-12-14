import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  const fetchProfile = async (userId) => {
    if (!userId) {
      setProfile(null)
      return null
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, email, avatar, bio, banner_color, banner_url, pronouns, avatar_decoration, profile_effect, nameplate_style, equipped_badges, custom_links, preferences, orbs_balance, quest_streak, last_quest_claim_date, equipped_banner, equipped_frame, orbs, unlocked_cosmetics, completed_quests, presence_status, status_emoji, status_text, last_seen_at, created_at')
      .eq('id', userId)
      .single()

    if (!error && data) {
      setProfile(data)
      return data
    }
    return null
  }

  useEffect(() => {
    let mounted = true

    const initSession = async () => {
      const timeout = new Promise((resolve) => setTimeout(resolve, 6000))
      try {
        await Promise.race([
          (async () => {
            const {
              data: { session: initialSession },
            } = await supabase.auth.getSession()

            if (!mounted) return

            setSession(initialSession)
            setUser(initialSession?.user ?? null)

            if (initialSession?.user) {
              await fetchProfile(initialSession.user.id)
            } else {
              setProfile(null)
            }
          })(),
          timeout,
        ])
      } finally {
        if (mounted) setLoading(false)
      }
    }

    initSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      }

      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (nextSession?.user) {
        await fetchProfile(nextSession.user.id)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signUp = async ({ email, password, username }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    })

    if (error) throw error

    if (data?.user && data?.session) {
      await fetchProfile(data.user.id)
    }

    return data
  }

  const signIn = async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw error

    if (data?.user) {
      await fetchProfile(data.user.id)
    }

    return data
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setUser(null)
    setProfile(null)
    setIsPasswordRecovery(false)
  }

  const resetPasswordForEmail = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    })
    if (error) throw error
  }

  const updatePassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
    setIsPasswordRecovery(false)
  }

  const signInWithOAuth = async (provider) => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    })
    if (error) throw error
  }

  const updateProfile = async (updates) => {
    if (!user?.id) return
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select('id, username, email, avatar, bio, banner_color, banner_url, pronouns, avatar_decoration, profile_effect, nameplate_style, equipped_badges, custom_links, preferences, orbs_balance, quest_streak, last_quest_claim_date, equipped_banner, equipped_frame, orbs, unlocked_cosmetics, completed_quests, presence_status, status_emoji, status_text, last_seen_at, created_at')
      .single()

    if (error) throw error
    if (data) setProfile(data)
    return data
  }

  const updateStatus = async ({ status_emoji, status_text }) => {
    return updateProfile({
      status_emoji: status_emoji || null,
      status_text: status_text?.trim() || null,
    })
  }

  const value = {
    session,
    user,
    profile,
    loading,
    isPasswordRecovery,
    signUp,
    signIn,
    signOut,
    resetPasswordForEmail,
    updatePassword,
    clearPasswordRecovery: () => setIsPasswordRecovery(false),
    signInWithOAuth,
    updateStatus,
    updateProfile,
    refreshProfile: () => fetchProfile(user?.id),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
