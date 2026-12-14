# White-Label Guide (5-Minute Rebrand)

Rebranding this platform requires editing **one configuration file** and swapping static assets.

## 1. Edit `client/src/config/brand.js`
Update the exported objects:
- `brand`: `name`, `tagline`, `description`, `domain`, `supportEmail`, `logoUrl`, `ogImageUrl`, `accentColor`, `defaultTheme`
- `currency`: `name` (e.g. `'Orbs'`, `'Coins'`, `'XP'`), `singular`, `symbol`
- `features`: Toggle `enableQuests`, `enableShop`, `enableStories`, `enableVoiceHuddles`, `enablePolls`, `enableBilling`, `enableTauriDownloads`, `enableDemoMode`
- `legal`: `termsUrl`, `privacyUrl`, `companyName`

## 2. Swap Static Brand Assets
Replace these files inside `client/public/`:
- `logo.png` (1024x1024 PNG)
- `icon-192.png` (192x192 PNG)
- `icon-512.png` (512x512 PNG)
- `icon-512-maskable.png` (512x512 PNG with ~15% safe-zone padding)
- `og-image.png` (1200x630 PNG social preview card)
- `manifest.json` (`name`, `short_name`, `theme_color`)

## 3. Customize Theme Tokens
Edit `client/src/index.css` CSS variables (`--bg-base`, `--bg-surface`, `--bg-elevated`, `--accent`, `--accent-hover`, `--text-bright`, `--text-normal`, `--text-muted`).
