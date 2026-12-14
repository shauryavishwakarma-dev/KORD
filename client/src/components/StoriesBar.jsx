import { m } from 'framer-motion'
import { Plus } from 'lucide-react'

export default function StoriesBar({
  currentUserId,
  profile,
  stories,
  viewedStoryIds,
  profilesById,
  onOpenCreateStory,
  onOpenStoryGroup,
}) {
  const myStories = stories.filter((s) => s.user_id === currentUserId)

  const friendStoryGroups = []
  const byUser = new Map()
  for (const s of stories) {
    if (s.user_id === currentUserId) continue
    if (!byUser.has(s.user_id)) byUser.set(s.user_id, [])
    byUser.get(s.user_id).push(s)
  }

  for (const [uid, userStories] of byUser.entries()) {
    const hasUnseen = userStories.some((s) => !viewedStoryIds.has(s.id))
    friendStoryGroups.push({
      userId: uid,
      profile: profilesById[uid] || { id: uid, username: 'Friend' },
      stories: userStories,
      hasUnseen,
    })
  }

  friendStoryGroups.sort((a, b) => Number(b.hasUnseen) - Number(a.hasUnseen))

  return (
    <div className="px-3 py-2.5 border-b border-white/[0.06]">
      <div className="flex items-center gap-3 overflow-x-auto pb-1">
        {/* Your Story */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                myStories.length > 0
                  ? onOpenStoryGroup({
                      userId: currentUserId,
                      profile: profile || { id: currentUserId, username: 'You' },
                      stories: myStories,
                    })
                  : onOpenCreateStory()
              }
              className={`h-11 w-11 rounded-full flex items-center justify-center text-xs font-bold uppercase transition-colors duration-150 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                myStories.length > 0
                  ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0c0c0f] bg-[#1a1a20] text-white'
                  : 'bg-[#141418] border border-white/15 text-zinc-300'
              }`}
            >
              {profile?.username?.slice(0, 2) || 'ME'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onOpenCreateStory()
              }}
              title="Add to your story"
              aria-label="Add to your story"
              className="absolute -bottom-0.5 -right-0.5 h-4.5 w-4.5 rounded-full bg-white text-black border-2 border-[#0c0c0f] flex items-center justify-center hover:bg-zinc-200 active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Plus className="h-2.5 w-2.5 stroke-[3]" />
            </button>
          </div>
          <span className="text-[10px] text-zinc-400 truncate max-w-[48px]">You</span>
        </div>

        {/* Friends' Stories */}
        {friendStoryGroups.map((group) => (
          <button
            key={group.userId}
            type="button"
            onClick={() => onOpenStoryGroup(group)}
            className="flex flex-col items-center gap-1 shrink-0 group active:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-md"
          >
            <div className="relative h-12 w-12 flex items-center justify-center">
              {group.hasUnseen ? (
                <span className="absolute inset-0 rounded-full story-ring-unseen p-[2px]" />
              ) : (
                <span className="absolute inset-0 rounded-full border-2 border-zinc-700" />
              )}
              <div className="relative h-[42px] w-[42px] rounded-full bg-[#18181d] border-2 border-[#0c0c0f] text-zinc-200 flex items-center justify-center text-xs font-semibold uppercase">
                {group.profile?.username?.slice(0, 2) || '?'}
              </div>
            </div>
            <span
              className={`text-[10px] truncate max-w-[48px] ${
                group.hasUnseen ? 'text-zinc-200 font-medium' : 'text-zinc-500'
              }`}
            >
              {group.profile?.username}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
