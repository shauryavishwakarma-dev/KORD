# 15-Minute Deployment Guide

## Step 1: Supabase Database (3 min)
1. Create a new Supabase project.
2. Open **SQL Editor** and run `supabase/schema_complete.sql` in full.
3. Grant your own user super-admin access:
   ```sql
   update public.profiles set is_admin = true where id = 'YOUR_USER_UUID';
   ```
4. Under **Authentication -> URL Configuration**, set Site URL to your production domain and add `https://your-domain.com/**` to Redirect URLs.

## Step 2: Supabase Edge Functions & Secrets (5 min)
Deploy the three Edge Functions:
```bash
supabase functions deploy turn-credentials
supabase functions deploy create-checkout
supabase functions deploy billing-webhook
```
Set server-side secrets:
```bash
supabase secrets set ALLOWED_ORIGIN=https://your-domain.com
supabase secrets set STRIPE_SECRET_KEY=sk_live_... STRIPE_WEBHOOK_SECRET=whsec_...
# Optional: Cloudflare Calls TURN or Metered TURN
supabase secrets set CLOUDFLARE_TURN_TOKEN_ID=... CLOUDFLARE_TURN_API_TOKEN=...
```
Point your Stripe/Razorpay webhook endpoint to:
`https://<your-project-ref>.supabase.co/functions/v1/billing-webhook`

## Step 3: Vercel Frontend Deploy (3 min)
1. Import the repository into Vercel with Root Directory `.` (uses root `vercel.json` and `client/vercel.json`).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables.
3. Deploy.

## Step 4: Desktop & Mobile Builds (Optional, 4 min)
Push a Git tag (`git tag v1.0.0 && git push origin v1.0.0`) to trigger `.github/workflows/release-apps.yml` for Windows (`.exe`) and Linux (`.deb`) Tauri v2 installers.
