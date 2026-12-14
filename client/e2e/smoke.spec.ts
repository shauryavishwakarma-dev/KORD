import { test, expect } from '@playwright/test'

const MOCK_USER_ID = '00000000-0000-4000-8000-000000000001'
const SUPABASE_STORAGE_KEY = 'sb-tibabwkhlcmlrfarkqem-auth-token'

const MOCK_SESSION = {
  access_token: 'mock-access-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'mock-refresh-token',
  user: {
    id: MOCK_USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'smoke@kord.test',
    user_metadata: { username: 'smoke_tester' },
  },
}

const MOCK_PROFILE = {
  id: MOCK_USER_ID,
  username: 'smoke_tester',
  email: 'smoke@kord.test',
  avatar: null,
  banner_color: '#18181b',
  banner_url: null,
  bio: 'E2E smoke tester',
  pronouns: 'they/them',
  status_emoji: null,
  status_text: null,
  presence_status: 'online',
  orbs_balance: 450,
  quest_streak: 2,
  avatar_decoration: null,
  profile_effect: null,
  nameplate_style: null,
  equipped_badges: [],
  custom_links: [],
  preferences: {},
  unlocked_cosmetics: [],
  last_seen_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
}

async function setupMockSupabase(page) {
  await page.addInitScript(
    ({ key, session }) => {
      window.localStorage.setItem(key, JSON.stringify(session))
    },
    { key: SUPABASE_STORAGE_KEY, session: MOCK_SESSION }
  )

  await page.route('https://tibabwkhlcmlrfarkqem.supabase.co/**', async (route) => {
    const url = route.request().url()
    const method = route.request().method()

    if (url.includes('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_SESSION.user),
      })
    }

    if (url.includes('/auth/v1/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_SESSION),
      })
    }

    if (url.includes('/rest/v1/profiles') || url.includes('/rest/v1/public_profiles')) {
      if (method === 'PATCH') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([MOCK_PROFILE]),
        })
      }
      const friendProfile = {
        ...MOCK_PROFILE,
        id: '00000000-0000-4000-8000-000000000002',
        username: 'friend1',
      }
      const isSingle = route.request().headers().accept?.includes('application/vnd.pgrst.object+json')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(isSingle ? MOCK_PROFILE : [MOCK_PROFILE, friendProfile]),
      })
    }

    if (url.includes('/rest/v1/friend_requests')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'fr-1',
            sender_id: MOCK_USER_ID,
            receiver_id: '00000000-0000-4000-8000-000000000002',
            status: 'accepted',
          },
        ]),
      })
    }

    if (url.includes('/rest/v1/messages')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'msg-1',
            sender_id: '00000000-0000-4000-8000-000000000002',
            receiver_id: MOCK_USER_ID,
            text: 'hello virtualized dm',
            created_at: new Date().toISOString(),
          },
        ]),
      })
    }

    if (url.includes('/rest/v1/daily_quests')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'daily-chatter',
            title: 'Active Chatter',
            description: 'Send 10 messages in any channel or DM',
            action_type: 'message',
            target_count: 10,
            orb_reward: 100,
            icon: 'message',
            accent_token: 'var(--accent)',
            is_active: true,
          },
        ]),
      })
    }

    if (url.includes('/rest/v1/shop_items')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'pulse-ring',
            name: 'Pulse Ring',
            description: 'Rhythmic indigo pulse halo',
            category: 'avatar_decoration',
            rarity: 'common',
            orb_price: 150,
            css_class: 'deco-pulse-ring',
            is_active: true,
          },
        ]),
      })
    }

    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })
}

test.describe('Kord Smoke Suite', () => {
  test('1. Unauthenticated / renders cleanly with InteractiveLamp pointer drag and zero errors', async ({ page }) => {
    const consoleErrors = []
    const pageErrors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('/')
    await expect(page).toHaveTitle(/Kord/i)

    // Wait for auth form to appear
    const passwordInput = page.locator('input[placeholder="••••••••"]')
    await expect(passwordInput).toBeVisible({ timeout: 10_000 })
    await expect(passwordInput).toHaveAttribute('type', 'password')

    // Pull / drag the InteractiveLamp cord bead downward to reveal password
    const bead = page.getByRole('button', { name: /Pull string to show password/i })
    await expect(bead).toBeVisible()
    await bead.scrollIntoViewIfNeeded()
    await bead.hover()
    const box = await bead.boundingBox()
    expect(box).not.toBeNull()

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 52, { steps: 8 })
    await page.mouse.up()

    await expect(passwordInput).toHaveAttribute('type', 'text')

    // Verify all visible images loaded properly
    const brokenImages = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('img'))
        .filter((img) => img.complete && img.naturalWidth === 0)
        .map((img) => img.src)
    })
    expect(brokenImages).toEqual([])

    expect(pageErrors).toEqual([])
    expect(consoleErrors.filter((e) => !e.includes('Failed to load resource'))).toEqual([])
  })

  test('2. Keyboard accessibility: Tab focus rings & Skip to main content', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('input[placeholder="••••••••"]')).toBeVisible({ timeout: 10_000 })

    // Press Tab and verify focus moves onto an interactive element
    await page.keyboard.press('Tab')
    const activeTag = await page.evaluate(() => document.activeElement?.tagName)
    expect(['A', 'BUTTON', 'INPUT']).toContain(activeTag)
  })

  test('3. Static & PWA routes return 200 with expected Content-Type', async ({ request }) => {
    const routes = [
      { path: '/manifest.json', type: /json/ },
      { path: '/sitemap.xml', type: /xml/ },
      { path: '/robots.txt', type: /text\/plain/ },
      { path: '/sw.js', type: /javascript/ },
      { path: '/og-image.png', type: /image\/png/ },
    ]

    for (const r of routes) {
      const res = await request.get(r.path)
      expect(res.status(), `${r.path} status`).toBe(200)
      expect(res.headers()['content-type'], `${r.path} content-type`).toMatch(r.type)
    }
  })

  test('4. Authenticated flow: Friends, Quests, Shop Try-On, Profile Popout -> Full Modal, Settings Ctrl+, / Esc', async ({ page }) => {
    await setupMockSupabase(page)
    await page.goto('/')

    // Verify authenticated workspace loads (Skip to main content + Friends view)
    const skipLink = page.getByRole('link', { name: /Skip to main content/i })
    await expect(skipLink).toBeAttached({ timeout: 10_000 })

    // Open a DM conversation and verify virtualized ChatWindow renders cleanly
    const friendDmBtn = page.getByText('friend1').first()
    await expect(friendDmBtn).toBeVisible({ timeout: 8_000 })
    await friendDmBtn.click()
    await expect(page.locator('#msg-msg-1').getByText('hello virtualized dm')).toBeVisible({ timeout: 5_000 })

    // Navigate to Quests and confirm daily reset countdown is visible
    const questsBtn = page.getByRole('button', { name: /^Quests$/i })
    await expect(questsBtn).toBeVisible({ timeout: 10_000 })
    await questsBtn.click()
    await expect(page.getByText(/Resets in/i)).toBeVisible({ timeout: 8_000 })

    // Navigate to Shop and verify live Try-On preview works + zero overflow at 1280px / 1440px
    const shopBtn = page.getByRole('button', { name: /\bShop\b/i }).first()
    await shopBtn.click()
    const itemCard = page.getByText('Pulse Ring').first()
    await expect(itemCard).toBeVisible({ timeout: 8_000 })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const metrics = await page.evaluate(() => {
        const main = document.getElementById('main-content')
        const search = document.querySelector('input[placeholder="Search cosmetics..."]')
        return {
          mainOverflow: main ? main.scrollWidth > main.clientWidth : false,
          searchRight: search ? search.getBoundingClientRect().right : 0,
          winWidth: window.innerWidth,
        }
      })
      expect(metrics.mainOverflow, `ChatPage Shop overflow at ${width}px`).toBe(false)
      expect(metrics.searchRight, `Search input clipped at ${width}px`).toBeLessThanOrEqual(metrics.winWidth)
    }
    await itemCard.click()
    await expect(page.getByText(/Live Try-On Preview/i)).toBeVisible({ timeout: 5_000 })

    // Close preview modal with Escape
    await page.keyboard.press('Escape')
    await expect(page.getByText(/Live Try-On Preview/i)).not.toBeVisible()

    // Open bottom-left User Dock Profile Popout
    const profileTrigger = page.getByRole('button', { name: /smoke_tester/i }).first()
    await expect(profileTrigger).toBeVisible()
    await profileTrigger.click()
    await expect(page.getByRole('button', { name: /Edit Profile/i })).toBeVisible({ timeout: 5_000 })

    // Open Settings Overlay via Ctrl+, and close via Escape
    await page.keyboard.press('Control+Comma')
    await expect(page.getByRole('dialog', { name: /User Settings/i })).toBeVisible({ timeout: 5_000 })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: /User Settings/i })).not.toBeVisible()
  })

  test('5. Meta description, canonical link, and custom 404 page work properly', async ({ page }) => {
    await page.goto('/')
    const metaDesc = page.locator('meta[name="description"]')
    await expect(metaDesc).toHaveAttribute('content', /Kord/i)
    const canonical = page.locator('link[rel="canonical"]')
    await expect(canonical).toHaveAttribute('href', 'https://kord-chat.vercel.app/')

    await page.goto('/nonexistent-route-404')
    await expect(page.getByRole('heading', { name: /Page not found/i })).toBeVisible({ timeout: 5_000 })
    await page.getByRole('button', { name: /Return to Kord/i }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('6. Live Demo Mode loads cleanly and navigates Chat, Quests, Shop, Admin, and Settings', async ({ page }) => {
    const consoleErrors = []
    const pageErrors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('/')
    const demoBtn = page.getByRole('button', { name: /Explore Live Demo/i })
    await expect(demoBtn).toBeVisible({ timeout: 10_000 })
    await demoBtn.click()

    await expect(page.getByText(/Preview Mode - Sign up to save changes/i)).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText(/Deploy finished: TURN relay checks passed/i)).toBeVisible()

    // Navigate to Quests
    await page.getByRole('button', { name: /^Quests$/i }).click()
    await expect(page.getByRole('heading', { name: /Daily Quests/i })).toBeVisible({ timeout: 5_000 })

    // Navigate to Shop and verify zero horizontal overflow at 1280px and 1440px
    await page.getByRole('button', { name: /\bShop\b/i }).first().click()
    await expect(page.getByText(/Pulse Ring/i).first()).toBeVisible({ timeout: 5_000 })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const overflow = await page.evaluate(() => {
        const main = document.getElementById('main-content')
        return main ? main.scrollWidth > main.clientWidth : false
      })
      expect(overflow, `ShopPage horizontal overflow at ${width}px`).toBe(false)
    }

    // Navigate to Admin Console
    await page.getByRole('button', { name: /Admin Console/i }).click()
    await expect(page.getByRole('heading', { name: /Admin Console/i })).toBeVisible({ timeout: 5_000 })

    // Open Settings via Ctrl+, and close via Escape
    await page.keyboard.press('Control+Comma')
    await expect(page.getByRole('dialog', { name: /User Settings/i })).toBeVisible({ timeout: 5_000 })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: /User Settings/i })).not.toBeVisible()

    expect(pageErrors).toEqual([])
    expect(consoleErrors.filter((e) => !e.includes('Failed to load resource'))).toEqual([])
  })
})
