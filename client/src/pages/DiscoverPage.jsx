import { useEffect, useMemo, useState } from 'react'
import { Compass, Search, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const CATEGORIES = ['All', 'Gaming', 'Tech & Dev', 'Study', 'Music', 'Creative']

export default function DiscoverPage({
  joinedCommunities = [],
  onSelectCommunity,
  onJoinedCommunity,
}) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [publicServers, setPublicServers] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [joiningId, setJoiningId] = useState(null)

  useEffect(() => {
    setLoading(true)
    supabase
      .from('communities')
      .select('id, name, description, icon, category, is_public, created_at')
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(40)
      .then(({ data }) => {
        setPublicServers(data || [])
        setLoading(false)
      })
  }, [])

  const joinedSet = useMemo(() => new Set(joinedCommunities.map((c) => c.id)), [joinedCommunities])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return publicServers.filter((s) => {
      const catMatch = category === 'All' || (s.category || 'Tech & Dev') === category
      const textMatch =
        !q || s.name?.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q)
      return catMatch && textMatch
    })
  }, [publicServers, category, query])

  const handleJoin = async (server) => {
    if (!user?.id || joiningId) return
    setJoiningId(server.id)
    try {
      const { error } = await supabase.from('community_members').insert({
        community_id: server.id,
        user_id: user.id,
        role: 'member',
      })
      if (error && error.code !== '23505') throw error
      await onJoinedCommunity?.(server)
      toast.success(`Joined ${server.name}!`)
    } catch (err) {
      toast.error(err?.message || 'Could not join server')
    } finally {
      setJoiningId(null)
    }
  }

  return (
    <main id="main-content" className="flex-1 h-full bg-[var(--bg-canvas)] overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Hero */}
        <div className="rounded-[10px] bg-[var(--bg-surface)] border border-white/[0.08] p-6 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-xs font-semibold">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Discover Communities</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-bright)]">
            Find your community on Kord
          </h1>
          <div className="relative max-w-lg mx-auto">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Explore gaming, tech, study, or creative servers..."
              className="w-full pl-10 pr-4 py-2.5 rounded-[6px] bg-[var(--bg-base)] border border-white/[0.08] text-sm text-[var(--text-bright)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  category === cat
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-bright)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <p className="text-sm text-[var(--text-muted)] text-center py-8">Loading communities...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] text-center py-8">No public communities matched your search.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((s) => {
              const isJoined = joinedSet.has(s.id)
              return (
                <div
                  key={s.id}
                  className="rounded-[8px] bg-[var(--bg-surface)] border border-white/[0.08] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="h-20 bg-[var(--bg-dock)] relative border-b border-white/[0.06]">
                      <div className="absolute -bottom-5 left-4 h-12 w-12 rounded-[10px] bg-[var(--bg-elevated)] border-4 border-[var(--bg-surface)] flex items-center justify-center text-sm font-bold text-[var(--text-bright)] overflow-hidden">
                        {s.icon ? <img src={s.icon} alt="" className="h-full w-full object-cover" /> : s.name?.slice(0, 2).toUpperCase()}
                      </div>
                    </div>
                    <div className="pt-7 px-4 pb-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-[var(--text-bright)] truncate">{s.name}</h2>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-base)] text-[var(--text-muted)] shrink-0">
                          {s.category || 'Tech & Dev'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                        {s.description || 'A public Kord community server.'}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" /> Public
                    </span>
                    {isJoined ? (
                      <button
                        type="button"
                        onClick={() => onSelectCommunity?.(s)}
                        className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-base)] border border-white/10 text-xs font-semibold text-[var(--text-bright)] hover:bg-[var(--bg-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        Open Server
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={joiningId === s.id}
                        onClick={() => handleJoin(s)}
                        className="px-3 py-1.5 rounded-[4px] bg-[var(--success)] text-white text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        {joiningId === s.id ? 'Joining...' : 'Join Server'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
