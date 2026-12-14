import { createContext, useContext, useEffect, useState } from 'react'
import { brand } from '../config/brand'

const THEME_KEY = 'kord-theme-v2'
const LAYOUT_KEY = 'kord_chat_layout'
const LEGACY_LAYOUT_KEY = 'whatschat_chat_layout'

export const THEME_PRESETS = [
  { id: 'discord', label: `${brand.name} Indigo`, swatch: '#20222b' },
  { id: 'obsidian', label: 'Obsidian', swatch: '#050507' },
  { id: 'carbon', label: 'Carbon', swatch: '#0c0c0e' },
  { id: 'midnight', label: 'Midnight', swatch: '#04060c' },
]

const VALID_THEMES = new Set(THEME_PRESETS.map((t) => t.id))

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY)
      return saved && VALID_THEMES.has(saved) ? saved : 'discord'
    } catch {
      return 'discord'
    }
  })

  const [chatLayout, setChatLayout] = useState(() => {
    try {
      const saved = localStorage.getItem(LAYOUT_KEY) ?? localStorage.getItem(LEGACY_LAYOUT_KEY)
      return saved === 'bubbles' ? 'bubbles' : 'cozy'
    } catch {
      return 'cozy'
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_KEY, chatLayout)
    } catch {
      // ignore
    }
  }, [chatLayout])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, chatLayout, setChatLayout }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
