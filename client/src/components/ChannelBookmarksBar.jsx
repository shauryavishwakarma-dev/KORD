import { useState } from 'react'
import { Bookmark, Plus, X, ExternalLink } from 'lucide-react'

export default function ChannelBookmarksBar({
  bookmarks = [],
  onAddBookmark,
  onDeleteBookmark,
}) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim() || !url.trim()) return
    const normalizedUrl = /^https?:\/\//i.test(url.trim())
      ? url.trim()
      : `https://${url.trim()}`
    await onAddBookmark({ title: title.trim(), url: normalizedUrl })
    setTitle('')
    setUrl('')
    setAdding(false)
  }

  return (
    <div className="px-4 py-1.5 bg-[var(--bg-sidebar)]/70 border-b border-[var(--border-hairline)] flex items-center gap-2 overflow-x-auto relative">
      <Bookmark className="h-3 w-3 text-zinc-500 shrink-0" />

      {bookmarks.map((bm) => (
        <div
          key={bm.id}
          className="group inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[11px] text-zinc-300 hover:text-white shrink-0"
        >
          <a
            href={bm.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:underline"
          >
            <span className="max-w-[140px] truncate">{bm.title}</span>
            <ExternalLink className="h-2.5 w-2.5 text-zinc-500" />
          </a>
          <button
            type="button"
            onClick={() => onDeleteBookmark(bm.id)}
            className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-400 transition-opacity"
            title="Remove bookmark"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>
      ))}

      {adding ? (
        <form onSubmit={handleSubmit} className="inline-flex items-center gap-1.5 shrink-0">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            autoFocus
            className="w-24 px-2 py-0.5 rounded bg-[var(--bg-base)] border border-white/15 text-[11px] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
          />
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-36 px-2 py-0.5 rounded bg-[var(--bg-base)] border border-white/15 text-[11px] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
          />
          <button
            type="submit"
            className="px-2 py-0.5 rounded bg-[var(--accent)] text-white text-[10px] font-semibold"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="text-zinc-500 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] shrink-0 transition-colors"
        >
          <Plus className="h-3 w-3" />
          <span>Add bookmark</span>
        </button>
      )}
    </div>
  )
}
