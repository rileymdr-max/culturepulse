# CulturePulse Playbook

How the site is built, where its data comes from, how the scores work, what it runs on, and how to change it.

_Last updated: December 9, 2026_

> **This is a living document.** Every change to the site should update the matching section here, and add a line to the [Change log](#9-change-log) at the bottom. Claude is instructed to do this automatically (see `CLAUDE.md`). No passwords or keys go in this file.

**Online copy:** a readable version of this playbook is pinned in your claude.ai sidebar ([CulturePulse Playbook](https://claude.ai/artifact/9RYdjLUyNWAExoX9otPSch)). Claude republishes it whenever this file changes (`scripts/build-playbook-page.mjs`).

**Companion file:** [MAINTENANCE-NOTES.md](MAINTENANCE-NOTES.md) holds the reminders and "if something breaks" checklists (token renewals, password rotation, open issues).

---

## Contents

1. [What CulturePulse is](#1-what-culturepulse-is)
2. [How the site is built](#2-how-the-site-is-built)
3. [Where the data comes from (scraping)](#3-where-the-data-comes-from-scraping)
4. [How Claude (AI) is used](#4-how-claude-ai-is-used)
5. [Scores and how they're calculated](#5-scores-and-how-theyre-calculated)
6. [Plans, limits and accounts](#6-plans-limits-and-accounts)
7. [Platforms and subscriptions](#7-platforms-and-subscriptions)
8. [How to update the site](#8-how-to-update-the-site)
9. [Change log](#9-change-log)

---

## 1. What CulturePulse is

CulturePulse is a rebuild of MullenLowe's **Speedbag** process as a subscription product (P Street Consulting). It finds subculture conversations *before* they go mainstream (the "24–72 hour head start") and turns them into content briefs a brand can act on.

It's organised in five layers:

| Layer | What it does | Status | Main code |
|---|---|---|---|
| 1. Subculture intelligence | Builds a profile for any subculture from live social data + AI | Built | `lib/subculture-enricher.ts`, `lib/subculture-generator.ts` |
| 2. Monitor engine | Re-scrapes each watched subculture on a schedule and stores snapshots | Built (auto-runs paused, see §8.4) | `lib/monitor-engine.ts` |
| 3. Acceleration scoring + alerts | Turns snapshots into Velocity, Momentum, Cross-Platform and Breakout Score; emails breakouts | Built | `lib/acceleration.ts`, `lib/email.ts` |
| 4. Content intelligence | Writes a creative brief from a subculture + its live signal | Built | `lib/content-intelligence.ts` |
| 5. Multi-tenant / white-label | Workspaces, branding, billing | Partly built (workspaces, branding, Stripe code; custom domain + API access "coming soon") | `app/api/workspaces`, `lib/plans.ts`, `lib/stripe.ts` |

**Live URLs:** https://www.culture-pulse.com (main) and https://culturepulse-ashy.vercel.app (Vercel's own address).

### The main screens (signed in)

| Screen | Path | What it does |
|---|---|---|
| Home / Discover | `/dashboard` | Type a subculture or idea → live scrape + AI profile ("Discover search") |
| Subculture library | `/dashboard/subcultures` | Saved subculture profiles (pre-built + custom), shown as cards with a category icon, Live data / Draft tags (Live data = the profile has been checked against a real scrape) and logos of each profile's main platforms, plus at-a-glance tiles (profiles, categories, live data, picks) and icon category filters. Without full-library access, locked profiles show a teaser and can be unlocked with a "pick". Each profile (`/dashboard/subcultures/[slug]`) opens as a visual page: bold lead line, at-a-glance tiles (main platforms, moments, icons, terms), live-signal panel when monitored, a **Live snapshot** card (what the last scrape found on each platform, plus the top posts) for profiles with live data, jump links, and numbered card sections for language, moments, icons (sentiment-coloured), platforms (logos), **top creators** (up to 5 per platform, when a creator scan has run; §3.3b), psychographics, brand fit and media sources |
| Signal Board (Monitors) | `/dashboard/monitors` | Watched subcultures with Breakout Scores; "Run all now" |
| Briefs | `/dashboard/briefs` | AI content briefs. The list shows urgency filter tiles (All / 🔥 Act now / This week / Monitor) and a card per brief with its urgency, first line of "The moment", subculture, velocity and platform logos. Each brief opens as a visual page: urgency sticker, at-a-glance tiles (window, velocity, angle and platform counts), jump links, and colour-coded cards with real platform logos (Simple Icons, `components/platform-logo.tsx`) for the moment, angles (with a yellow "Example" box), platforms and brand fit. Layout lives in `components/brief-view.tsx`; "Copy as text" still gives the plain version |
| Brand Audit | `/dashboard/brand-audit` | Enter a brand's social handles → its "subculture DNA" + new discoveries. "Your brands" lists saved brands (removing one frees a brand slot); "Download PDF" prints the report |
| Audience | `/dashboard/audience` | Audience overlap by handle (shares the Brand Audit allowance) |
| Compare | `/dashboard/compare` | **Hidden for now.** Removed from the nav and the Pro plan list; the page still exists but nothing links to it. Plan: rebuild it to compare subcultures from the Library (see MAINTENANCE-NOTES) |
| Billing / Workspace / Admin | `/dashboard/billing`, `/workspace`, `/admin` | Plan, usage, Snapshot purchase; team and branding; **Waitlist** (early-access requests: invite, remove, download CSV), sign-up approvals and setting plans by hand |

Public pages: homepage `/` (sections: hero, demo video, how it works, Audience Audit, Subculture Library with example top creators, briefs + alerts, pricing), `/waitlist` ("Request early access" form, used while sign-ups are closed; see §6), `/login`, `/register`, `/onboarding` (2 steps: brand-handle audit → results; accounts with no plan and no Snapshot first choose between buying a Snapshot and seeing plans), `/join/[token]` (workspace invites).

---

## 2. How the site is built

### Tech stack

| Piece | What we use | Notes |
|---|---|---|
| Framework | **Next.js 14** (App Router), TypeScript | Pages in `app/`, API routes in `app/api/` |
| Styling | Tailwind CSS + our own UI components (`components/ui`) | **F2 brand**: paper #F2EDE3, ink #111110, green #0B6B45, mint, yellow, lilac; Anton / DM Sans / JetBrains Mono; ink outlines with offset shadows. No blue/orange. Tokens in `app/globals.css`, recipes in `components/marketing/brand.tsx` |
| Database | **PostgreSQL on Neon**, via **Prisma** | Schema in `prisma/schema.prisma`; changes go through `prisma/migrations/` |
| Login | **NextAuth** (email + password, JWT sessions) | Before launch, accounts are invite-only (waitlist, §6); new sign-ups need admin approval; one-click read-only demo account |
| Hosting | **Vercel** (Pro) | Every push to `main` deploys production; other branches get preview links |
| Scheduled jobs | **Vercel Cron** (`vercel.json`) | Monitors every 6h, weekly digest Mondays 08:00 UTC |
| Scraping | **Apify** actors | See §3 |
| AI | **Anthropic Claude** (`claude-opus-5-5`) | See §4 |
| Email | **Resend** from `hello@culture-pulse.com` | Breakout alerts, weekly digest, sign-up approvals, waitlist confirmations and invites. Replies go to `meg@culture-pulse.com` (the `RESEND_REPLY_TO` setting) |
| Payments | **Stripe** | Checkout, customer portal, webhook in `app/api/billing/` |
| Charts | Recharts | |
| Data fetching in the browser | TanStack Query (`hooks/`) | |
| Analytics | Vercel Web Analytics + Speed Insights | Cookieless |

### How a request flows

```
Browser page (app/dashboard/...)
   → hook in hooks/ (TanStack Query)
   → API route in app/api/...           ← checks login, plan limits, demo read-only rules
   → lib/... (scraping via Apify, AI via Claude, scoring)
   → Prisma → Neon Postgres              ← results saved
```

### Folder map

| Folder | What's in it |
|---|---|
| `app/` | Every page and API route |
| `components/` | Shared UI (`ui/` = buttons, cards; `marketing/` = homepage + brand) |
| `hooks/` | Browser-side data hooks |
| `lib/` | The engine: scraping, AI, scoring, plans, email, auth |
| `lib/platforms/` | Older per-platform search layer (live + mock for each platform) |
| `prisma/` | Database schema and migrations |
| `scripts/` | Seed scripts, password/token rotation helpers |
| `public/` | Images, demo video files |

### Key database tables

`User` (with `plan`, `approvedAt`), `Subculture` (profiles; `status` = draft/approved/archived, `demoVisible` = whether demo sessions can see it, defaults true), `Monitor` (`demoVisible` defaults false — admin curates which monitors sync to demo), `ContentBrief` (`demoVisible` defaults false), `MonitorSnapshot` (one row per platform per run: post count, engagement, top posts), `AuditLog` (one row per brand audit run, stored JSON result; `demoVisible` defaults false), `SavedSearch`, `TrackedCommunity`, `WaitlistEntry` (early-access requests: name, email, company, role, use case, plan interest, source; `invitedAt` / `joinedAt`), workspace/organisation tables.

### Mock data

Every platform has a `mock.ts` fallback. If keys are missing, or `FORCE_MOCK_DATA=true`, the app shows realistic made-up data instead of failing. Brand Audit also falls back to mock data if Apify or Claude are unavailable.

---

## 3. Where the data comes from (scraping)

We don't use the official social-media APIs (they're expensive or need approval). Instead we run **Apify actors** — ready-made scrapers hosted by Apify — and pay per run/result from Apify credit.

All calls go through one helper, `lib/apify.ts` → `runActor()`. It runs the actor, waits for it to finish, and returns the results. If a run times out it keeps whatever partial results were already saved (useful for TikTok). If a platform fails, the others still return.

### 3.1 Discover search + Monitors (the core signal)

Code: `lib/subculture-enricher.ts`. The search phrase is cut down to its key words first (filler words like "who", "online", "community" are dropped; the first 3 remaining words are used).

| Platform | Apify actor | What we ask for | What we measure |
|---|---|---|---|
| Reddit | `harshmaur/reddit-scraper` | 25 posts, relevance-sorted, past year | Posts grouped by subreddit; **engagement = upvotes + 3 × comments**; subreddit sizes |
| TikTok | `clockworks/tiktok-scraper` | 1 search, 15 results, 1 GB memory (~47s) | **Total views**; top hashtags; top videos by plays |
| X / Twitter | `apidojo/tweet-scraper` | 30 latest tweets | **Engagement = likes + 2 × retweets + replies** |
| YouTube | `streamers/youtube-scraper` | 10 videos, sorted by views | **Total views** |
| Instagram | `apify/instagram-scraper` | Hashtag page (two words joined, e.g. `#homecoffee`, falling back to one word), 20 posts from the last 7 days | Posting rate (posts/day) and, on monitors, **re-checked engagement** (see below) |
| Bluesky | `lexis-solutions/bluesky-posts-scraper` | 2 searches, 25 top posts each, last 7 days: the key words as an exact phrase (`"home coffee"`) and joined as a hashtag (`#homecoffee`) | Claude's relevance check first (below), then **engagement = likes + 2 × (reposts + quotes) + replies**, same as X |
| Twitch | `automation-lab/twitch-scraper` ("streams by game") | Claude picks up to 2 Twitch categories (below); the 20 biggest English live streams in each | **Live viewers** across the matching streams at the moment of the scrape; top streams and streamers |
| Google Trends | `apify/google-trends-scraper` | Past 12 months, weekly | **Search interest 0–100** (latest full week); rising/stable/declining; related searches |

**Bluesky relevance check:** Bluesky's search is loose ("home coffee" also finds "working from home… coffee break") and can return adult posts. Claude reads every post and keeps only those really about the subculture; adult, spam and bot posts are always dropped. In testing, "home coffee" kept 5 of 24 posts and "retro gaming" kept 32 of 48. Code: `lib/platform-checks.ts`.

**Twitch categories:** Twitch can't be searched by keyword. It's organised by **category**: each game has one, plus topics like Retro, Music, Food & Drink and Sports. Claude picks up to 2 categories where the subculture actually streams, or none (most non-gaming subcultures get none, so Twitch is skipped). A whole-game category (e.g. Minecraft) counts every stream. A broad one (e.g. Food & Drink) only counts streams whose titles and tags are about the subculture. Monitors keep the categories from their last run, so they track the same streams each time. Twitch numbers are **live right now**, not over a time window, so they change with the time of day.

**14-day window (Discover search + library):** Discover search and the library refresh only use content from the **last 14 days**, so Live snapshots show what's happening now. Discover searches also keep 2-letter words ("reality TV", "PC build"); monitors still drop them so their scores stay comparable. Monitors still use the inputs in the table above, so their scores stay comparable run to run.

| Platform | With the 14-day window |
|---|---|
| Reddit | Top 50 posts of the past month, then only those posted in the last 14 days are kept |
| TikTok | 50 search results, then only videos from the last 14 days are kept (TikTok's own date filter times out) |
| X / Twitter | 30 latest posts, from 14 days ago onward |
| YouTube | 20 most-viewed videos from this month, then only the last 14 days are kept |
| Instagram | Unchanged: last 7 days |
| Bluesky | Same 2 searches, posts from the last 14 days |
| Twitch | Unchanged: live streams right now |
| Google Trends | Score = last full week; rising/declining = last week vs the week before. Related searches (past year) are given to Claude but not shown on the card |

Smaller subcultures can have little or nothing on a platform in 14 days; that platform is then left off the snapshot.

**Instagram engagement (monitors only):** a hashtag only lists its newest posts, which are minutes old with no likes yet. So each monitor run re-visits the posts the *previous* run found and measures likes + comments + shares + views÷10, per post per day since posting (×10 to keep precision). The first run has nothing to re-check, so it's left out of scores.

**Monitors only scrape the platforms they track** (all eight by default). Before Dec 1, 2026 they scraped every platform and threw the rest away.

**Approximate costs:** Reddit ~$0.06 per search (billed per post); Google Trends ~$0.005 per term; Bluesky ~$0.05 per search plus ~$0.01 of Claude; Twitch ~$0.04 per category (nothing when no category fits). A 5-monitor "Run all" ~$0.60–1.00 now that Bluesky and Twitch are included.

### 3.2 Brand Audit + Audience

Code: `lib/platforms/audience-live.ts`, `lib/brand-audit.ts`. Scrapes posts *mentioning* the brand's handles, then matches hashtags/keywords against a library of known communities.

| Platform | Apify actor |
|---|---|
| X / Twitter | `apify/twitter-scraper` |
| Reddit | `apify/reddit-scraper` |
| TikTok | `clockworks/tiktok-scraper` |
| Instagram | `apify/instagram-scraper` |
| YouTube | `streamers/youtube-scraper` |
| Pinterest | `silentflow/pinterest-scraper-ppr` |
| Bluesky | `lexis-solutions/bluesky-posts-scraper` (posts mentioning the brand name, and its full handle if it has a dot, e.g. `nike.com`) |

Each platform is capped at 4 communities before being sent to Claude so no one platform (especially X) dominates.

### 3.3 Other scrapers

| Feature | Actor | Code |
|---|---|---|
| Ad intel (what brands advertise to this audience) | `apify/facebook-ads-scraper` (public Meta Ad Library) | `lib/ad-library.ts` |
| Spike content (posts behind a spike) | twitter / reddit / tiktok / instagram scrapers | `app/api/spike-content/route.ts` |
| Older community search | `trudax/reddit-scraper-lite`, `apidojo/tweet-scraper`, `apify/instagram-profile-scraper`, etc. | `lib/platforms/*/live.ts` |

### 3.3a Library refresh (keeping pre-built profiles live)

The pre-built library profiles were first written by Claude alone. The **library refresh** scrapes eight sources for each approved profile, then asks Claude to update the profile against what the scrape shows (§4). The profile gets the **Live data** tag and a **Live snapshot** card on its page.

**The snapshot listens to fans, not to the subject.** It counts fans and people discussing the subculture. It leaves out posts by the subject itself: the shows, brands, networks, studios, teams, leagues, cast, talent and press outlets. Their reach would drown out the fans. Instead, it reads the **comments** on their posts, because those commenters are fans.

| Step | What happens |
|---|---|
| 1. Search plan | Claude reads the profile (its subreddits, hashtags, keywords, icons, moments) and picks where fans talk: up to 4 fan subreddits, fan hashtags for TikTok and Instagram, discussion phrases for X, TikTok and YouTube (e.g. "Housewives reunion reaction", not "Bravo"), one Google Trends term, up to 2 Twitch categories (§3.1), and a list of official/press accounts to leave out. Every phrase must name the subject, so it can't match unrelated posts. Built once and saved with the snapshot, so every refresh looks in the same places |
| 2. Scrape | All platforms, last 14 days only. Bluesky searches the plan's X phrases and goes through the Bluesky relevance check (§3.1), which also drops the plan's official/press accounts. Twitch uses the plan's categories (live streams right now). Plans saved before Dec 1, 2026 get their Twitch categories picked at the next refresh |
| 3. Who posted it? | Accounts on the saved list are removed. Claude then checks every other poster (name, followers, verified badge, bio, sample post) and removes official, cast/talent and press accounts, plus posts that aren't about the subculture at all. When unsure, it keeps the account |
| 4. Fan comments | For the 2 biggest official/press posts on TikTok, YouTube, Instagram and X, it reads the top comments. The card shows the best ones under **"Fans on official & press posts"** |
| 5. Reddit | Only the plan's fan subreddits and subreddits named after the subculture. Other subreddits a keyword search turns up are dropped |

The card ends with a line saying how many official/press posts were left out and naming the main ones (e.g. "Bravo, Hayu, BuzzFeed UK…").

| What | Detail |
|---|---|
| How to run | `npm run refresh:subcultures` (all approved profiles not refreshed in the last 30 days). `-- --only=slug` does one profile. `-- --snapshot-only` replaces the Live snapshot but leaves the profile text alone. `-- --new-plan` rebuilds the search plan (e.g. if a profile looks in the wrong places). A full refresh also runs the creator scan (§3.3b); `-- --no-creators` skips it |
| Time window | Last 14 days (§3.1). The snapshot card says "Posts from the 14 days before [date]" |
| Safety | If fewer than 2 platforms return data, the profile is left unchanged. Name, slug and category never change. If Claude leaves a field out when updating a profile, the old value is kept |
| Cost and time | Roughly $1 per profile for the snapshot (more searches, the poster check and fan comments), about $1 for the creator scan (§3.3b), plus about $0.30–0.50 if the profile text is also updated. About 3–4 minutes each (the creator scan is the slow part; it runs alongside the snapshot), two at a time. All 62 profiles: roughly $130–155 and about 2 hours |
| How often | Every 1–3 months is enough. Monitored subcultures already get fresh data on their own |
| Backup | Before the first run (2026-11-19) every profile was saved to `research/library-backup-2026-11-19.json` (local only, not in git) |

Code: `lib/fan-snapshot.ts` (plan, scrape, poster check, fan comments), `lib/subculture-refresh.ts`, `scripts/refresh-subcultures.ts`, `lib/reddit-communities.ts`. New custom profiles saved from Discover search still use the simpler §3.1 search and get the Live data tag when their scrape returned data.

### 3.3b Top creators (library profiles)

Each library profile can show a **Top creators** section: up to 5 independent creators per platform with the most engagement per post over the **last 90 days**. Code: `lib/creator-scan.ts`.

| Step | What happens |
|---|---|
| 1. Find | A separate search from the snapshot, using the same search plan: TikTok (video search, last 3 months), YouTube (past year, by relevance), Instagram (**popular reels** for a fan hashtag and a fan phrase) and X (top posts, last 90 days) |
| 2. Leave out | Official accounts, cast/talent, brands and press, using the same Claude poster check as the snapshot |
| 3. Shortlist | The 8 accounts per platform with the most engagement in what the search found |
| 4. Profile check | Each shortlisted account's own page is scraped: follower count and their latest posts (TikTok 12, YouTube 10, Instagram 12, X up to 20) |
| 5. Topic check | Claude (Sonnet) reads each creator's bio and recent posts, drops anyone who doesn't regularly post about the subculture, and writes a few words on what they make |
| 6. Rank | Average engagement per post (§5.10); top 5 per platform are kept |

| Platform | Actor (find) | Actor (profile check) |
|---|---|---|
| TikTok | `clockworks/tiktok-scraper` (search) | `clockworks/tiktok-scraper` (profiles) |
| YouTube | `streamers/youtube-scraper` (search) | `streamers/youtube-scraper` (channel pages) |
| Instagram | `apify/instagram-search-scraper` (popular reels) | `apify/instagram-scraper` ("details": followers + latest 12 posts) |
| X | `apidojo/tweet-scraper` (top posts) | `apidojo/tweet-scraper` (each account's own posts) |

**Why Instagram now works:** the snapshot's Instagram hashtag feed only shows posts that are minutes old, with no likes yet. The creator scan finds people through Instagram's *popular reels* search instead, then reads each creator's own recent posts, which have had days to collect likes. Posts under 2 days old are left out of every platform's averages for the same reason. (The Live snapshot's Instagram tile still uses the hashtag feed.)

**Re-runs never wipe a platform:** if one platform's scrape fails or finds nobody on a re-run (TikTok's search sometimes times out), that platform keeps its previous creators. The run's output marks those as "(kept)". Search phrases sent to Instagram have punctuation swapped for spaces (Instagram rejects "D&D", "women's" and similar).

**Reddit is left out:** Reddit posters have no follower counts or creator pages to rank.

A platform with no creators who pass the topic check is simply not shown (e.g. Sourdough has none on X). If a creator's page can't be scraped, they're ranked on the posts the search found and marked "Based only on the posts our search found".

| What | Detail |
|---|---|
| How to run | Comes with every full refresh. To add creators without touching the rest: `npm run refresh:subcultures -- --creators-only` (every profile with a snapshot but no creators list, or one older than 30 days); add `--only=slug` for one profile |
| Cost and time | About $1 per profile, 3–4 minutes. All 62 profiles: about $60–70 |
| Where it's saved | Inside the profile's Live snapshot data (`signalData.creators`); no database change |
| Used by Claude | A full refresh passes the creators list to Claude, so real creator names can feed the profile's Icons and Media sources |
| New profiles | Profiles saved from Discover search don't get a creators list straight away (the scan takes too long for a web request). They get one at their next library refresh |

### 3.4 What's *not* live

- **Facebook organic** and **Substack** are mock / unused. (Facebook would need Meta app approval.)
- Official Reddit, X, TikTok, Instagram, Bluesky and Twitch API keys are not used; Apify replaces them.
- Bluesky and Twitch aren't in the Top creators scan (§3.3b) yet. Twitch isn't in Brand Audit: brands rarely stream.

---

## 4. How Claude (AI) is used

AI calls use model **`claude-opus-5-5`**, except the library snapshot's poster check, the creator topic check and the Bluesky/Twitch checks, which use the faster, cheaper **`claude-sonnet-5-5`**. All use the `ANTHROPIC_API_KEY` stored in Vercel. Each call uses a "tool" schema so Claude returns structured data, not free text.

| Feature | File | Input | Output |
|---|---|---|---|
| **Subculture profile** | `lib/subculture-generator.ts` | Subculture name + the live scraped data from §3.1 | Keywords, vernacular, categorical behaviours, moments, media sources, icons, platforms, psychographics, adjacent subcultures, brand fit + red flags (Speedbag's 4-quadrant input doc) |
| **Library refresh** | `lib/subculture-generator.ts` → `refreshSubcultureProfile` (adaptive thinking) | An existing profile + a fresh scrape (§3.3a) | The same profile, updated: keeps what's still accurate, adds real terms, hashtags, communities, creators and moments from the scrape, drops what's outdated |
| **Snapshot search plan** | `lib/fan-snapshot.ts` → `buildSearchPlan` (adaptive thinking) | A library profile | Where its fans talk on each platform + the official/press accounts to leave out (§3.3a). Built once per profile |
| **Snapshot poster check** | `lib/fan-snapshot.ts` → `findOfficialAccounts` (Sonnet) | Everyone who posted in a snapshot scrape | Which accounts are official, cast/talent or press, and which posts are off-topic, so the snapshot counts fans only |
| **Creator topic check** | `lib/creator-scan.ts` → `topicCheck` (Sonnet) | Shortlisted creators' bios and recent posts (§3.3b) | Which creators really post about the subculture, plus a few words on what each makes |
| **Bluesky relevance check** | `lib/platform-checks.ts` → `filterRelevant` (Sonnet, low effort) | Every Bluesky post a search returns (and broad-category Twitch stream titles) | Which ones are really about the subculture; adult, spam and bot posts always dropped (§3.1) |
| **Twitch category pick** | `lib/platform-checks.ts` → `pickTwitchCategories` (Sonnet, low effort) | Subculture name (+ description) | Up to 2 Twitch categories, or none (§3.1) |
| **Brand Audit** | `lib/brand-audit.ts` (adaptive thinking) | Communities/topics from §3.2 | Audience summary, 5–8 matched subcultures with **match %**, newly discovered subcultures, platforms, themes |
| **Content brief** | `lib/content-intelligence.ts` (adaptive thinking) | Subculture profile + (if from a monitor) its Acceleration Signal and top posts | Headline, **urgency**, moment summary, content angles, platform strategy, brand fit |

Prompt rules worth knowing: Brand Audit weights platforms equally and tells Claude not to let X dominate; match % must be "realistic, not flattering". A brief with no live signal defaults to "Monitor" urgency.

---

## 5. Scores and how they're calculated

### 5.1 Acceleration Signal (Signal Board, subculture pages, briefs, alerts)

Code: `lib/acceleration.ts`. Built from a monitor's stored snapshots (last ~80 rows ≈ 10 runs across eight platforms). For each platform the "count" is its **engagement** number from §3.1 (falls back to post count for old rows).

| Score | How it's calculated |
|---|---|
| **Velocity** (per platform) | Latest run vs. the average of the previous up-to-7 runs: `(latest − avg) ÷ avg × 100`. Needs 2+ runs. |
| **Velocity** (overall) | Average of the per-platform velocities that have data |
| **Momentum** | On the platform with the most history: compare the average of the newer half of runs with the older half. >10% up = **Rising**, >10% down = **Falling**, else **Stable**. Needs 4+ runs. |
| **Cross-Platform Strength** (0–100) | Do platforms agree? 1 platform = 30. If all (or a majority of 2+) are rising: geometric mean of the rising velocities ÷ 1.5 × share rising, max 100. All cooling = 15. Disagreeing = 20. |
| **Breakout Score** (0–100) | 50% velocity score (−20% → 0, +60% → 100) + 25% momentum (Rising 100 / Stable 50 / Falling 20) + 25% cross-platform |
| **Breakout?** | Breakout Score ≥ 70 **or** overall velocity ≥ 50% |

### 5.2 Signal tiers (labels on the Signal Board)

Code: `lib/signal-tier.ts`.

| Tier | Rule |
|---|---|
| Breakout | Breakout? is true |
| Trending | Breakout Score ≥ 55 |
| Rising | Breakout Score ≥ 35, or velocity > +5% |
| Cooling | Velocity < −5% |
| Stable | Anything else |

### 5.3 Breakout alerts

After each monitor run, if the monitor is a breakout and no alert went out in the last 24 hours, the owner gets an email (Pro and Studio plans only). Code: end of `runMonitor` in `lib/monitor-engine.ts`.

### 5.4 Weekly digest score

Code: `computeAccelerationScore` in `lib/monitor-engine.ts`. A simplified Breakout Score for ranking monitors in the Monday email: velocity of one engagement stream mapped −20% → 0, +60% → 100.

### 5.5 Brief urgency

Chosen by Claude when it writes the brief. **Act now** = 24–72 hour window; **This week** = 7-day window; **Monitor** = signal still building. Labels in `lib/brief-urgency.ts`.

### 5.6 Brand Audit match %

Set by Claude (1–100) from the scraped signals, labelled **strong / moderate / emerging**. Before Claude, communities are ranked by how many scraped hashtags/keywords match each one, and an **overlap %** is estimated from that rank (`lib/platforms/audience-live.ts`).

### 5.7 Spikes (tracked communities)

Code: `lib/spike-detection.ts`. Compares the last two snapshots of a tracked community:

| Spike | Rule | High if |
|---|---|---|
| New topic | Topic not in the previous snapshot | Always high |
| Rising topic | Jumped 2+ places in the ranking | 3+ places |
| Category surge | Category volume up 30%+ | 75%+ |
| Size surge | Community size up 5%+ | 15%+ |

### 5.8 Similarity score (Compare)

Code: `lib/similarity.ts`. 0–100 = 40% topic overlap (shared trending topics) + 30% conversation-category pattern + 20% size closeness (log scale) + 10% if same platform.

### 5.9 Google Trends direction

Monitors: average of the latest 4 weeks vs. the first 4 weeks of the year: >15% higher = rising, >15% lower = declining. Discover search and library snapshots (14-day window): last full week vs. the week before, same 15% thresholds.

### 5.10 Top creators ranking

Code: `lib/creator-scan.ts`. For each creator, only their own posts from the last 90 days that are at least 2 days old count.

| Number | How it's worked out |
|---|---|
| **Avg engagement** (the ranking) | (likes + comments + shares/reposts) ÷ number of posts. Ranked within each platform only, since a TikTok like and a YouTube like aren't comparable |
| Avg views | Views ÷ posts (TikTok, YouTube, Instagram reels, X) |
| Engagement rate | Avg engagement ÷ followers. Can pass 100% when one post goes viral beyond a small creator's following |

---

## 6. Plans, limits and accounts

Code: `lib/plans.ts` (plans, Snapshot, sales link), `lib/plan-usage.ts` (counting and checks). Monthly limits reset on the 1st of each month (UTC). Brand Audits and custom subcultures are counted in the `UsageEvent` table. Audits count **per brand**: re-running a brand already audited this month doesn't use up another audit.

**There is no free plan.** An account without a subscription ("No plan", stored as `free`) can only browse library teasers. The paid way in is the one-time **Brand Culture Snapshot**.

| | Starter | Pro | Studio | Enterprise |
|---|---|---|---|---|
| Price / month | $349 | $1,195 | $3,500 | From $8,000, annual contract (sales call) |
| Annual billing | $3,490/yr | $11,950/yr | $35,000/yr | In contract |
| Brand slots | 1 | 3 | 7 | Unlimited |
| Brands audited / month | 1 | 5 | 15 | Unlimited |
| Re-run the same brand | Once a week | Once a week | Once a week | Once a day |
| Library | 10 profiles you pick | 25 you pick | 50 you pick | Full + custom research |
| Custom subcultures / month | – | 2 | 8 | Unlimited |
| Active monitors | 3 | 10 | 25 | Unlimited |
| Monitor refresh | Once a day | Twice a day | 4× a day | 4× a day |
| Briefs / month | 5 | 30 | 100 | Unlimited |
| Seats (incl. owner) | 1 | 3 | 10 | Unlimited |
| Workspaces | – | 1 | 7 | Unlimited |
| Discover search, weekly digest, full acceleration scores | ✓ | ✓ | ✓ | ✓ |
| Breakout alerts (Compare when it returns) | – | ✓ | ✓ | ✓ |
| White-label branding | – | – | ✓ | ✓ |

**How the limits work:**
- **Brand slot:** each brand with a saved audit holds one. Re-auditing a brand you already have doesn't need a new slot. Removing a brand under "Your brands" on the Brand Audit page frees its slot.
- **Brands audited / month:** the number of *different* brands audited this month. Re-runs of a brand already counted are free, but each brand can be re-run at most once a week (once a day on Enterprise; `auditRerunDays` in `lib/plans.ts`), because every run costs Apify and Claude.
- **Monitor refresh:** how often each monitor may run (`monitorRunsPerDay`). The scheduled job fires every 6 hours and only runs monitors whose plan allows it; "Run all now" and a card's "Run now" follow the same rule (the button shows "Refreshed" until the next slot). The admin account is never held back.
- **Only Enterprise is unlimited.** Write a fair-use number into each Enterprise contract (e.g. up to 100 monitors): 100 monitors at 4× a day is about $1,900/month of scraping.
- **Library picks:** Starter picks 10 full profiles, Pro 25, Studio 50; only Enterprise opens the whole library. The demo account always sees the whole library. A pick can be swapped out 30 days after it was added. Monitors and briefs only work on profiles the account can open.
- **Seats:** the owner plus everyone in, or invited to, workspaces they own. Each person counts once.
- **Enterprise:** has no checkout. "Talk to us" opens the Calendly link (`SALES_URL`). After the contract is signed, set the account's plan by hand in Admin → Sign-ups (plan dropdown). The change shows up for them within about 30 seconds, with no need to sign out. Accounts paying through Stripe change plans in Stripe instead.
- Studio's internal id is still `agency` (database + `STRIPE_PRICE_AGENCY`). Don't rename the id. Enterprise "API access" and "SSO" are advertised as "coming soon".
- The admin account always gets Enterprise.

**Brand Culture Snapshot ($499, one-time):** one Brand Audit credit, a PDF of the report (browser "Save as PDF"), and 3 library picks. If the buyer starts a plan within 30 days, Stripe takes $499 off the first payment, using the coupon in `STRIPE_COUPON_SNAPSHOT_CREDIT`. When the plan's own audits run out, Snapshot credits are used instead.

**Why these prices (pricing v3, Dec 9, 2026):** fixed platform costs are about $330–410/month (§7), so one or two customers cover them. Even a customer who uses every limit costs at most about $33 (Starter), $164 (Pro) or $677 (Studio) a month to serve, so each plan keeps 81–91% after usage and Stripe fees. Monitors are the biggest cost (~$0.16 per run), then Brand Audit re-runs (~$1.50 each, estimated). Customers who signed up on older prices keep them until moved in Stripe.

**Not built yet (planned):** paid add-ons (extra brand slot $99, or $79 on Studio; 5 extra audits $149; extra custom subculture $99).

**Accounts:**
- **Pre-launch waitlist (since Dec 9, 2026):** sign-ups are **closed** until launch (January 2027). Every "Get started" / "Choose plan" button on the public site goes to `/waitlist` instead, a short form (name, work email, company, role, optional "what would you use it for"). No account or password is created.
  - **What happens on submit:** the person gets a "You're on the list" email; you get an alert email with their details. Clicking a plan's button adds that plan to their entry, and `?utm_source=linkedin` (or `?ref=…`) on the link you post is saved as their source. Sending the form again with the same email updates the entry quietly. A hidden field catches bots, and each visitor gets 5 tries a minute.
  - **Letting someone in:** Admin → **Waitlist** → **Invite**. They get an email with a personal link (`/register?invite=…`) that prefills their name and email; the account they create is approved straight away. The link works once. The admin screen also shows the link with a **Copy link** button, to send it yourself (e.g. in a LinkedIn message). **Download CSV** exports the list (for HubSpot or a spreadsheet).
  - **Who can still create accounts while closed:** waitlist invitees, people with a pending workspace invite (via their `/join/…` link → "Create your account"), and the admin. Everyone else who reaches `/register` is pointed to the waitlist.
  - **The switch:** the Vercel setting `NEXT_PUBLIC_SIGNUPS_OPEN`. Unset (or anything but `true`) = closed. At launch set it to `true` and redeploy: buttons go back to "Get started" → `/register` with admin approval as below. Code: `lib/launch.ts` (also holds the "January 2027" label).
- **Sign-up approval:** new users can't sign in until approved in Admin → Sign-ups. Workspace invitees, waitlist invitees and the admin are auto-approved.
- **Demo account** (`demo@culture-pulse.com`, "Explore the platform" button): read-only snapshot of the admin account's curated data. It can't trigger Apify or Claude, so it costs nothing. Any new read-only page must be added to the allowlist in `lib/demo-policy.ts` or it breaks for demo visitors.
  - **Curation:** in Admin → Demo, toggle which monitors, briefs, and audit runs appear in the demo (Eye/EyeOff per item). Click "Update demo now" to push your selections — the demo only updates when you do this (no longer auto-refreshes hourly). `demoVisible` defaults to `false` for new items so nothing leaks in by accident.
  - **What it shows:** only items flagged `demoVisible=true` on the source account are copied. Subcultures have a separate `demoVisible` toggle in Admin → Subculture Library (defaults `true`; approved + demoVisible entries only).
  - **Source account:** controlled by `DEMO_SOURCE_EMAIL` env var (defaults to `rileymdr@gmail.com`).

---

## 7. Platforms and subscriptions

What the project runs on. **Check the actual plan and billing in each dashboard** — prices change; update this table when they do.

**Costs and renewal dates** are tracked in the [CulturePulse Subscriptions](https://claude.ai/artifact/SxHM2Bw8xdwMnfRH6kNt77) sheet (cost, billing cycle, next renewal, monthly and yearly totals). Add a row there whenever you sign up for or cancel something. Its **Usage** and **Hours** tabs are filled in automatically every Monday morning by a Claude scheduled task ("CulturePulse weekly usage + hours log", in the Claude app's Scheduled section): Apify spend comes straight from Apify, Anthropic API and Vercel spend are read from their billing pages in Chrome, and last week's hours come from `scripts/work-hours.py`. That script estimates hands-on time from Claude Code session time stamps and commit times (activity less than 30 minutes apart counts as one work block). It can't see planning in claude.ai chats or time away from the computer.

| Service | What it's for | Plan / cost notes | Where to manage it | Settings it needs (in Vercel) |
|---|---|---|---|---|
| **Vercel** | Hosting, deploys, cron jobs, analytics | **Pro** plan, about $21/month. Analytics within included allowance; don't turn on "Web Analytics Plus" ($10/mo) unless needed | vercel.com → project **culturepulse** | — |
| **Neon** | Postgres database (production + preview branches) | **Free** plan (1 GB storage, 100 compute hours/month). Project **culture pulse**, in your own Neon login (not the "Neon × Vercel" one) | console.neon.tech | `DATABASE_URL`, `DIRECT_URL` (separate for Production and Preview) |
| **Apify** | All social scraping (§3) | **Scale** plan, $199/month (includes $199 of usage; since Nov 11, 2026). Estimated usage ~$60–100/month once auto-runs are on (5 monitors × 4/day; Bluesky and Twitch, added Dec 1, 2026, roughly doubled the earlier ~$35–40 estimate), more with more monitors/users. Still inside the $199 included | console.apify.com | `APIFY_API_TOKEN` |
| **Anthropic** | Claude for profiles, audits, briefs (§4) | Prepaid credits, auto-reload to $50 when below $10 (~$40/month so far) | console.anthropic.com | `ANTHROPIC_API_KEY` |
| **Resend** | Email (alerts, digest, approvals, waitlist) | **Free** plan (3,000 emails/month). Sending domain `culture-pulse.com` verified (its records live on `send.` and `resend._domainkey`, separate from Google's) | resend.com | `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_REPLY_TO` (where replies go; set to meg@culture-pulse.com, falls back to rileymdr@gmail.com if removed) |
| **Stripe** | Subscriptions / payments | Checkout + portal + webhook built | dashboard.stripe.com | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER/PRO/AGENCY` (monthly), `STRIPE_PRICE_STARTER_ANNUAL/PRO_ANNUAL/AGENCY_ANNUAL`, `STRIPE_PRICE_SNAPSHOT` (one-time $499), `STRIPE_COUPON_SNAPSHOT_CREDIT` ($499 off, once), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |
| **GitHub** | Code storage (`rileymdr-max/culturepulse`) | Push token **expires Feb 7, 2027** (see MAINTENANCE-NOTES) | github.com | — |
| **Squarespace** | Domain registration + DNS for `culture-pulse.com` | Annual domain renewal | squarespace.com → Domains | — |
| **Google Workspace** | Business email: `meg@culture-pulse.com` | **Business Starter**, 1 user, bought through Squarespace Dec 9, 2026: $3.50/month first year, then $7/month | admin.google.com (users, aliases); billing in Squarespace → Domains → culture-pulse.com → Email | — |
| **Claude (Anthropic) subscription** | Claude Code / desktop app used to build the site | Your Claude plan | claude.ai | — |
| **ElevenLabs** | Voice-over for the demo video (voice "Matilda") | Paid plan (commercial use) | elevenlabs.io | Key lives in the demo-video folder, not the site |
| **Remotion** | Builds the demo video (sibling folder `culturepulse-demo-video`) | Free software | — | — |
| **Upstash Redis** (optional) | Rate limiting across servers | Not currently set up; app uses in-memory limits | upstash.com | `UPSTASH_REDIS_REST_URL/TOKEN` |

Other required Vercel settings: `NEXTAUTH_SECRET` (login), `CRON_SECRET` (locks the scheduled jobs), `DEMO_SOURCE_EMAIL` (optional, which account the demo copies), `NEXT_PUBLIC_SIGNUPS_OPEN` (leave unset until launch; `true` opens sign-ups, §6).

**Business email:** `meg@culture-pulse.com` is a Google Workspace inbox (set up Dec 9, 2026). Replies to any email the site sends land there. The domain's mail records (MX, SPF, DKIM) are in Squarespace DNS. Don't delete them, or mail to culture-pulse.com bounces and your sent mail may land in spam.

**Planned, not set up yet: HubSpot (free CRM).** For following up with waitlist leads once there are more than about 20 active conversations. Until then the waitlist lives in Admin → Waitlist. See MAINTENANCE-NOTES for when and how.

**Not used / not needed:** official Reddit, X, TikTok, Instagram and Facebook API keys (Apify replaces them); Vercel KV/Postgres.

---

## 8. How to update the site

### 8.1 With Claude (the usual way)

1. Open the **Claude desktop app → Code tab** in the project folder (`Claude Speedbag Project`).
2. Describe the change in plain words, e.g. *"Add a Compare button to the search results"* or *"Change the Pro price to $899."*
3. Claude edits the code, checks it in the built-in browser preview, and updates this playbook.
4. Review what changed, then say **"commit and push"**. Pushing to `main` deploys to the live site in ~2 minutes.
5. For bigger or riskier changes, ask Claude to **"do this on a branch"** (it uses a separate worktree). You get a Vercel **preview link** to check before merging.

Useful things to ask Claude:
- "Turn monitor auto-runs back on" (before launch)
- "Why is the Signal Board showing X?" / "Check the Vercel logs for errors"
- "Update the playbook" (if something was missed)
- "Rotate the Apify token" (there's a helper script: `scripts/rotate-apify-token.sh`)

Tips: never paste passwords or keys into the chat — paste them straight into Vercel/the website. Another Claude session may also be working in this folder, so ask for a branch if two things are happening at once.

### 8.2 Without Claude

**One-time setup on a computer:** install Node.js 18+, Git, and Docker Desktop (for a local database). Then in Terminal:

```bash
git clone https://github.com/rileymdr-max/culturepulse.git
```

```bash
cd culturepulse && npm install
```

Copy `.env.local.example` to `.env.local` (mock data mode works with no keys). Start a local database with `docker-compose up -d`, then `npx prisma migrate deploy`.

**Make a change:**

```bash
npm run dev
```

Open http://localhost:3000, edit files (common spots below), and the page reloads as you save. Then:

```bash
git add -A && git commit -m "Describe the change"
```

```bash
git push
```

Vercel deploys automatically. Watch it at vercel.com → culturepulse → Deployments; if a build fails, the log there shows why.

**Common edits and where they live:**

| To change… | Edit |
|---|---|
| Plan prices, limits, feature lists | `lib/plans.ts` (and the Stripe price in the Stripe dashboard) |
| Homepage copy | `app/page.tsx`, `components/marketing/` |
| Colours / fonts | `app/globals.css`, `components/marketing/brand.tsx` |
| Turn monitor auto-runs on/off | `lib/monitor-schedule.ts` → `MONITOR_AUTO_RUN` |
| How often monitors / digest run | `vercel.json` (UTC cron times) |
| Score thresholds | `lib/acceleration.ts`, `lib/signal-tier.ts` |
| AI instructions | `SYSTEM_PROMPT` in `lib/subculture-generator.ts`, `lib/brand-audit.ts`, `lib/content-intelligence.ts` |
| Which scraper / how many results | `lib/subculture-enricher.ts` |
| Library snapshot: where it searches, who it leaves out | Rerun with `npm run refresh:subcultures -- --only=slug --snapshot-only --new-plan`; the rules are in `PLAN_PROMPT` in `lib/fan-snapshot.ts` |
| Email wording | `lib/email.ts` |
| A setting/key | Vercel → culturepulse → Settings → Environment Variables, then **Redeploy** |

**Database changes:** edit `prisma/schema.prisma`, run `npx prisma migrate dev --name what-changed` **only after** checking `DIRECT_URL` in `.env` points at your local database (otherwise it changes the live one). Commit the new folder in `prisma/migrations/`; production applies it on deploy.

**Undo a bad deploy:** Vercel → culturepulse → Deployments → pick the last good one → **⋯ → Promote to Production**. Then fix the code.

### 8.3 Before launch checklist

- [ ] Set `MONITOR_AUTO_RUN = true` in `lib/monitor-schedule.ts`
- [ ] Make library profiles majority real data: rebuild them from larger scrapes, keep only what the posts show, hide profiles without enough data (see MAINTENANCE-NOTES)
- [ ] Stripe in live mode with real price ids
- [ ] In Stripe **live** mode, create: monthly prices Starter $349 / Pro $1,195 / Studio $3,500; annual prices $3,490 / $11,950 / $35,000; a one-time $499 "Brand Culture Snapshot" price; a $499-off "once" coupon. Put their ids in the Vercel settings listed in §7
- [x] Hide Compare (done 2026-11-13; rebuild for subcultures later)
- [ ] Look into the `Apify error 400` in the monitor job logs
- [ ] Top up / set a budget alert on Apify and Anthropic
- [ ] Open sign-ups: set `NEXT_PUBLIC_SIGNUPS_OPEN = true` in Vercel (Production) and redeploy (§6)
- [ ] Email the waitlist that CulturePulse is open (invite the rest from Admin → Waitlist, or download the CSV for a launch email)
- [ ] Decide whether HubSpot is needed yet (see MAINTENANCE-NOTES)

### 8.4 Current state of scheduled jobs

| Job | Schedule (UTC) | Status |
|---|---|---|
| `/api/monitors/run` | Every 6 hours (each monitor runs 1, 2 or 4× a day by plan) | **Paused** since Nov 11, 2026 (fires, then skips). Run manually with "Run all now". |
| `/api/digest` | Mondays 08:00 | On |

---

## 9. Change log

Newest first. One line per change that affects anything in this playbook.

| Date | Change |
|---|---|
| 2026-12-09 | New business inbox `meg@culture-pulse.com` (Google Workspace, via Squarespace). Replies to site emails now go there instead of your Gmail. |
| 2026-12-09 | Replies to any email the site sends now go to your Gmail instead of bouncing (culture-pulse.com can send email but has no inbox yet). Change where they go with the `RESEND_REPLY_TO` setting. Site emails that fail to send are now logged with the reason. |
| 2026-12-09 | **Pre-launch waitlist:** sign-ups are closed until January. The site's "Get started" buttons now say "Request early access" and go to a short form at `/waitlist`; nobody gets an account without an invite. New **Admin → Waitlist** tab to invite people (personal link, auto-approved), remove them, or download a CSV. Turn sign-ups back on with the `NEXT_PUBLIC_SIGNUPS_OPEN` setting. HubSpot noted as the CRM to add later. |
| 2026-12-09 | **Pricing v3:** Starter $349, Pro $1,195, Studio $3,500 (7 brands, 15 audits, 25 monitors, 100 briefs, 7 workspaces), Enterprise from $8,000. Only Enterprise is unlimited; Pro and Studio now pick 25 / 50 library profiles. Monitors refresh once a day on Starter, twice on Pro, 4× on Studio and Enterprise. The same brand can be re-audited once a week (daily on Enterprise). Added the break-even notes to §6. |
| 2026-12-01 | Top creators: a re-run now keeps a platform's existing creators when its scrape fails (e.g. a TikTok timeout) instead of wiping them. Instagram creator search no longer fails on names with punctuation (Tabletop "D&D", Women's Sports, Indie Hackers). |
| 2026-12-01 | **Bluesky and Twitch added.** Bluesky runs in Discover search, monitors, the library refresh and Brand Audit. Claude checks every Bluesky post and drops off-topic and adult ones. Twitch shows live viewers and top streamers for subcultures that have a Twitch category (mostly gaming, e.g. Minecraft, Retro). Others skip it. Existing monitors that tracked all six platforms now track all eight. Monitors also now scrape only the platforms they track. |
| 2026-12-01 | Homepage: new **Subculture Library** section (nav link "Library") showing what a profile's Top creators list looks like, using made-up example creators. It replaces the small Library card; the Briefs and Alerts cards remain. |
| 2026-12-01 | Library profiles get a **Top creators** section: up to 5 independent creators per platform (TikTok, Instagram, YouTube, X) ranked by average engagement per post over 90 days, with followers, views, engagement rate and what they make. Instagram now works properly for creators: found through its "popular reels" search and measured on posts old enough to have their likes. Comes with each refresh (~$1 more per profile) or on its own with `--creators-only`. Tested on Sourdough and Sneakerheads. |
| 2026-11-19 | Library Live snapshots now listen to fans only. Claude plans where each subculture's fans talk (fan subreddits, fan hashtags, discussion phrases), and posts by the shows, brands, cast and press are left out. The comments on their posts are kept instead, as "Fans on official & press posts". Tested on Reality TV, Console Gaming and Surf (e.g. Reality TV TikTok: 0 → 61 fan videos). |
| 2026-11-19 | Fixed a crash on Console Gaming's page (a profile update had dropped a list). Profile updates now keep any field Claude leaves out. |
| 2026-11-19 | Live snapshot: Reddit "top communities" now favour subreddits named after the subculture and ones with several posts, instead of whichever had the single most popular post (Sneakerheads showed r/1000lbsisters; now r/Sneakers). Off-topic one-post subreddits and their posts are hidden. Applies to existing snapshots straight away. |
| 2026-11-19 | Live snapshots and Discover search now only use posts from the last 14 days (before, YouTube and TikTok could show years-old videos). All library profiles re-refreshed with the window. Monitors unchanged. |
| 2026-11-19 | Launch checklist: library profiles must be majority real data before launch (plan in MAINTENANCE-NOTES). |
| 2026-11-19 | Library refresh: all approved library profiles were re-checked against live scraped data from six platforms and updated by Claude. They now show the Live data tag and a Live snapshot card (platform numbers + top posts). Re-run any time with `npm run refresh:subcultures`. |
| 2026-11-17 | Hours tracking added: an Hours tab in the Subscriptions sheet (about 35 hours from March to mid-November), updated every Monday from `scripts/work-hours.py`. |
| 2026-11-17 | Playbook published as a private page pinned in the claude.ai sidebar; Claude republishes it with every playbook change. |
| 2026-11-17 | Weekly usage log added: every Monday a scheduled task adds Apify, Anthropic API and Vercel spend to the Usage tab of the Subscriptions sheet. |
| 2026-11-17 | Subscriptions sheet started to track every platform's cost, billing cycle and renewal date; linked from §7. Plan details in §7 corrected from the billing pages (Apify is on the $199/month Scale plan, not pay-as-you-go; Neon and Resend are free). |
| 2026-11-13 | Compare hidden: removed from the top nav and from the Pro plan's feature list, since nothing in the app could start a comparison. To come back later as a subculture comparison on the Library page. |
| 2026-11-13 | Library page redesigned: category icons, platform logos on each card, quick-stat tiles and a clearer picks notice. The Library list now also sends each unlocked profile's main platform names. |
| 2026-11-13 | Subculture profile pages redesigned in the same card style as briefs: same content, now with icons, platform logos, colour-coded sections and quick stats. |
| 2026-11-13 | Briefs list redesigned: urgency filter tiles and brief cards with a teaser line and platform logos. |
| 2026-11-13 | Brief pages redesigned: same text, now laid out as cards with icons, colour-coded sections and quick stats so they read lighter. |
| 2026-11-13 | Pricing v2: no free plan; one-time $499 Brand Culture Snapshot as the paid way in; plans now count brand slots, library picks, custom subcultures and seats; Pro $899; new Enterprise tier (sales call, set by hand in Admin); annual billing with 2 months free. Brand Audits now count per brand per month (re-runs of the same brand are free, once a day). |
| 2026-11-12 | Admin-controlled demo curation: `demoVisible` flags added to Monitor, ContentBrief, AuditLog. Admin → Demo tab lets you toggle per-item and push to demo on demand ("Update demo now"). Auto-hourly sync removed. |
| 2026-11-12 | Admin "View full profile" deep-link on audit history rows. Brand-audit page loads any saved run from URL `?id=`. Admin can view any user's audit log. |
| 2026-11-12 | Brand Audit history panel: "Previous runs" dropdown lets you reload any past audit without re-running. Auto-add: discovered subcultures from audits are silently saved as library drafts for admin review. Demo curation: `demoVisible` field on Subculture; admin can toggle per-subculture in Library tab; demo sessions see only approved + demoVisible subcultures. |
| 2026-11-12 | All emails (breakout alert, weekly digest, sign-up and approval) now use the F2 brand. Email links point to the live site address instead of the old Vercel address. |
| 2026-11-11 | MAINTENANCE-NOTES.md and the token/password rotation scripts now backed up on GitHub. |
| 2026-11-11 | Playbook created. |
| 2026-11-11 | Onboarding reworked to audit-first; homepage demo video + hero pop-up. |
| 2026-11-11 | Pricing tightened; Agency renamed Studio. Sign-up approval + read-only demo account. |
| 2026-11-11 | Monitor auto-runs paused. Reddit switched to `harshmaur/reddit-scraper`. Instagram engagement now measured by re-checking last run's posts. |
| 2026-11-11 | F2 brand applied across the signed-in app. `culture-pulse.com` connected; Resend domain verified. |
| 2026-11-10 | Vercel Analytics + Speed Insights on. Cron jobs locked with `CRON_SECRET`. |
| 2026-11-09 | Database moved to tracked migrations; preview database branch added; credentials rotated. Content briefs (Layer 4) shipped. |
