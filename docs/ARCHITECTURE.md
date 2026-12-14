# Architecture Overview

## System Diagram
```
Browser / Tauri v2 Desktop
   │
   ├── Static & SPA (Vercel CDN, immutable /assets/*, strict CSP)
   ├── Supabase Auth (Email/Password, Google/GitHub OAuth, Password Recovery)
   ├── Supabase Postgres + RLS + Realtime (DMs, Channels, Threads, Polls, Quests, Shop)
   ├── Supabase Storage (avatars, chat-attachments, stories-media)
   ├── Supabase Edge Functions
   │     ├── turn-credentials (ephemeral WebRTC TURN relay)
   │     ├── create-checkout (Stripe / Razorpay sessions)
   │     └── billing-webhook (HMAC-verified subscription & currency fulfillment)
   └── WebRTC Mesh (1:1 Voice/Video Calls & Channel Huddles)
```

## Security Model
- **Content Security Policy:** `script-src 'self'` with no `unsafe-inline` scripts, `frame-ancestors 'none'`, and strict `connect-src`.
- **Row-Level Security & Anti-Escalation:** All user tables enforce `auth.uid()` RLS policies; `public_profiles` excludes private `email` and `preferences`; `guard_profile_privileged_columns` trigger prevents non-admin users from modifying `is_admin`, `plan_tier`, or `is_suspended`.
- **Atomic Economy RPCs:** Quest rewards and Shop purchases execute inside `SECURITY DEFINER` PostgreSQL transactions with row-level locks (`FOR UPDATE`).

## Folder Map
- `client/src/config/brand.js` — Single-file white-label & feature flag configuration
- `client/src/pages/` — `AuthPage`, `ChatPage`, `DemoWorkspace`, `InvitePreviewPage`, `AdminDashboard`, `QuestsPage`, `ShopPage`, `FriendsPage`
- `client/src/components/settings/` — Lazy-loaded Settings shell + split sub-tabs
- `supabase/schema_complete.sql` — Consolidated idempotent database schema
- `supabase/functions/` — Edge Functions (`turn-credentials`, `create-checkout`, `billing-webhook`)
