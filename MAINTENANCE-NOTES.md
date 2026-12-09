# CulturePulse: maintenance notes

Things to remember about how CulturePulse is set up. No passwords or keys are stored in this file.

_Last updated: December 9, 2026_

---

## Coming up

### Mar 31, 2027: the Anthropic API key expires
- The live site uses the key **`culturepulse-live`** (made Dec 1, 2026), which **expires Mar 31, 2027**. Anthropic emails a warning 7 days before.
- The three older keys (`FRESH_culture pulse`, `new_culturepulse`, `culture_pulse`) expire Dec 6, 2026 and are no longer needed.
- **To replace it:** platform.claude.com → Settings → API keys → **Create key** → choose **Somewhere else** (not "Your own machine") → longest expiry → copy the `sk-ant-…` value (not the `apikey_…` ID). Paste it into Vercel → culturepulse → Settings → Environment Variables → `ANTHROPIC_API_KEY`, save, then **Redeploy**. Also paste it into `ANTHROPIC_API_KEY` in the local `.env` file.

### Before Dec 30, 2026: update the card Vercel charges
- The American Express card on Vercel's team billing expires **12/2026**. Vercel bills on the 30th (about $21/month).
- **Fix:** Vercel → team **rileymdr-max's projects** → Settings → Billing → Payment Method → add the new card and make it the default.

### Review the Apify plan
- Apify is on the **Scale plan, $199/month** (since Nov 11, 2026). It includes $199 of usage, but CulturePulse used about $36 in the first period.
- Worth checking whether a smaller plan covers the usage, especially before monitor auto-runs come back on (~$35–40/month expected).

### Around Feb 2027: refresh the library again
- The library profiles were refreshed with live data on Nov 19, 2026. Culture moves fast, so re-run every 1–3 months: ask Claude to "refresh the subculture library", or run `npm run refresh:subcultures` (about $30–50, about an hour). It skips profiles refreshed in the last 30 days.
- New approved profiles (for example from Brand Audit drafts) get picked up on the next run.

### Before launch: make sure library profiles are majority real data
- **Goal (decided Nov 19, 2026):** every subculture profile should be based mostly on real scraped data, not Claude's general knowledge.
- **Where it stands:** the Nov 19 refresh grounds profiles in a live scrape but still mixes in Claude's own knowledge, and samples are small (about 100 posts per profile).
- **What "real data" version would mean:** bigger scrapes (a few hundred posts, about $1–2 per profile); profiles rebuilt from the posts only; the code keeps a term, creator or community only if it actually appears in the posts; psychographics and brand fit drawn only from the posts, with links to them; "seen in N posts" on the page; profiles without enough data hidden as drafts. About $100–150 for the whole library.
- **To do it:** ask Claude to "make the subculture library real-data only".

### Before launch: turn automatic monitor runs back on
- **Why it's off:** since Nov 11, 2026, monitors only run when you click **Run all now** (or a card's run button), to save Apify credit while we build. Each run of 5 monitors costs roughly $0.30–0.50 in Apify credit, mostly Reddit.
- **What you'll see while it's off:** the Signal Board says "Auto-runs paused · run manually". The 6-hourly scheduled job still fires but skips.
- **To turn it back on:** in `lib/monitor-schedule.ts`, change `MONITOR_AUTO_RUN = false` to `true`, then commit and push. That's the only change; the schedule in `vercel.json` is still there. Or ask Claude to "turn monitor auto-runs back on".
- **At launch, expect about $35–40/month in Apify credit** for 5 monitors running 4 times a day (more as monitors are added).

### At launch (January 2027): open sign-ups
- **Right now (since Dec 9, 2026):** sign-ups are closed. Public buttons say "Request early access" and go to the waitlist form; only invited people can create accounts.
- **To open:** Vercel → culturepulse → Settings → Environment Variables → add `NEXT_PUBLIC_SIGNUPS_OPEN` = `true` (Production) → **Redeploy**. The buttons switch back to "Get started" straight away after the redeploy. Or ask Claude to "open sign-ups".
- **Then:** let the waitlist know. Invite people one by one from Admin → Waitlist, or download the CSV and send one launch email.
- To change the "January 2027" wording before then, edit `LAUNCH_LABEL` in `lib/launch.ts`.

### Business email (meg@culture-pulse.com)
- **Set up Dec 9, 2026:** Google Workspace Business Starter, 1 user, billed through Squarespace ($3.50/month for the first year, **then $7/month from Dec 2027**).
- Site emails reply to it via the Vercel setting `RESEND_REPLY_TO` (Production and Preview). Delete that setting and replies fall back to rileymdr@gmail.com.
- **If mail to culture-pulse.com stops arriving:** check Squarespace → Domains → culture-pulse.com → DNS still has Google's MX records, the `v=spf1 include:_spf.google.com ~all` TXT record and the `google._domainkey` TXT record. Resend's records (`send`, `resend._domainkey`) must stay too; they're separate.
- **If Resend reports a bounce to a culture-pulse.com address**, it blocks that address. Remove it under the bounced email → "Remove email address".
- **Free extra address:** add `hello@culture-pulse.com` as an alias in admin.google.com → Users → your user → Alternate emails.

### When waitlist follow-ups pick up: set up HubSpot (free CRM)
- **Decided Dec 9, 2026:** start with the built-in waitlist (Admin → Waitlist), and add **HubSpot Free** once you're actively following up with **more than about 20 people**, or want to track deals (stages, emails, meeting notes) instead of just a list.
- **Signs it's time:** you're keeping notes on leads somewhere else; you're losing track of who you emailed; a lead turns into a real sales conversation (proposal, pilot, Enterprise).
- **How:** create a free HubSpot account → import the CSV from Admin → Waitlist → **Download CSV**. Then ask Claude to "send new waitlist sign-ups to HubSpot automatically" (adds a HubSpot private-app key to Vercel; new entries are copied over as contacts). HubSpot is also available as a Claude connector (connect it via `/mcp` in Claude Code) so Claude can look up and update leads for you.
- **Cost:** free for the CRM. Paid tiers (about $20+/user/month) only for sequences or advanced reporting; not needed at first.

### Before launch: switch Stripe from Sandbox to live
- **Right now (since Nov 13, 2026):** Vercel Production uses Stripe **Sandbox** (test mode). Checkout only takes test cards (e.g. 4242 4242 4242 4242) and no real money moves.
- **What's set up in the Sandbox:** products Starter, Pro, Studio (monthly and yearly prices) and Brand Culture Snapshot ($499 one time); the coupon `snapshot-credit` ($499 off, once); and the webhook "culturepulse-billing" to `https://www.culture-pulse.com/api/billing/webhook` (4 events).
- **To go live:** in Stripe, switch to live mode and create the same products, prices, coupon and webhook (Stripe can copy products across). Then in Vercel, replace all 8 `STRIPE_PRICE_*` / `STRIPE_COUPON_SNAPSHOT_CREDIT` values with the live IDs, plus the 3 keys (`STRIPE_SECRET_KEY` starts `sk_live_`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` starts `pk_live_`, and the live webhook's `STRIPE_WEBHOOK_SECRET`). Redeploy afterwards. Or ask Claude to "move Stripe to live".

### Feb 7, 2027: the GitHub token expires

- **What you'll see:** `git push` stops working, with an "Authentication failed" error.
- **Fix (about 2 minutes):**
  1. Go to GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens**.
  2. Open **"culturepulse git push (Mac)"** and click **Regenerate token** (pick 90 days).
  3. Copy the new token. **Don't paste it into a chat or the command line.**
  4. Run a push. When git asks for a password, paste the token there. Your Mac's Keychain remembers it.
- **Tip:** ask Claude to do this with the macOS pop-up box, which is easier than the hidden terminal prompt.

---

## Good to know

### Weekly usage log (since Nov 17, 2026)
- Every Monday around 8:35 AM, a Claude scheduled task adds this week's Apify, Anthropic API and Vercel spend to the **Usage** tab of the CulturePulse Subscriptions sheet, and last week's hours worked to the **Hours** tab.
- Hours are an estimate from Claude Code session times and commits (`scripts/work-hours.py`). Planning in claude.ai chats and offline time aren't counted; add those by hand in the Notes column if you want them.
- It only runs while the Claude app is open (if it's closed, it runs when you next open it). The Anthropic and Vercel readings also need Chrome open and signed in.
- **If a row says "Signed out" or "Chrome not connected":** sign in to that site in Chrome, then open the task in the Claude app's **Scheduled** section and click **Run now**.

### Your local `.env` file points at the live database
- `DIRECT_URL` in `.env` points at the **production** database. It currently holds an old, dead password, so it can't connect, which is safe for now.
- **Before running database commands on your own computer** (`npx prisma migrate dev`, `npx prisma db push`), point `DIRECT_URL` at your local database. Otherwise those commands would change the live site's database.

### The local database was reset on Dec 9, 2026
- While setting up the waitlist, a Prisma check command emptied the **local** Docker database on your Mac (`culturepulse_db`). The live site's database (Neon) was not touched.
- The local database now has every table but no data, apart from a local-only admin login used for testing. That only matters if you run the site on your own computer: library profiles, monitors and briefs won't be there. Ask Claude to "copy the preview database into my local database" if you need them.

### Two databases: production and preview
| | Neon branch | Used by |
|---|---|---|
| **Production** | `production` (`ep-odd-breeze…`) | the live site, culturepulse-ashy.vercel.app |
| **Preview** | `preview` (`ep-little-sun…`, recreated Dec 1, 2026) | Vercel preview links for branches |

- Both live in the **culture pulse** project in your own Neon login. The "Neon × Vercel" login is a different, unused account.
- Vercel has a separate `DATABASE_URL` and `DIRECT_URL` for **Production** and for **Preview**.

**If preview builds fail with "P1001: Can't reach database server":** the Neon `preview` branch has probably been deleted. (This happened by Dec 1, 2026: Neon gives new branches an "Auto-delete" setting, and the default is 1 day.) Fix:
1. Neon → culture pulse → Branches → **+** → name `preview`, **Auto-delete: Never**, parent `production`, "Branch data and schema" → Create.
2. Click **Show password** on the new branch's connection details.
3. Vercel → culturepulse → Settings → Environment Variables → edit the **Preview** `DATABASE_URL` (the `-pooler` address) and `DIRECT_URL` (same address without `-pooler`) to the new branch's address and password. Leave Production alone.
4. Redeploy the failed preview.

**Preview settings drift (found Dec 9, 2026):** Vercel keeps separate copies of several settings for Preview, and they don't follow Production when you change it. On Dec 9 the Preview `DATABASE_URL` still pointed at the deleted Nov 9 database (only `DIRECT_URL` had been moved on Dec 1), and the Preview `RESEND_FROM` was still the Nov 7 test sender `onboarding@resent.dev` (a typo Resend rejects), so preview sites couldn't save data or send email. When you change a Production setting, check whether its Preview copy needs the same change. **A changed setting only takes effect after a redeploy.**

A preview build can also fail once with `An error occurred in next/font`. That's the build failing to download Google Fonts; redeploying fixes it.

### Database changes now go through migrations
- Since Nov 9, 2026, schema changes are saved as files in `prisma/migrations/` and applied automatically on every deploy.
- The old, outdated migration folders were moved to `../culturepulse-old-migrations` (next to the project folder). **Never copy them back.**

### Preview links work for every branch (fixed Nov 9, 2026)
- Previews no longer need a `NEXTAUTH_URL` setting; the app works out its own address on Vercel.
- Long branch names get a shortened preview address (e.g. `culturepulse-git-design-dashboard-2e129c-…`). Find it on the deployment in Vercel.

### Analytics (on since Nov 10, 2026)
- **Vercel → culturepulse → Analytics:** visitors, page views, top pages, referrers, countries. Cookieless, so no cookie banner is needed.
- **Vercel → culturepulse → Speed Insights:** real-visitor load speed.
- Uses the plan's included allowance; extra cost only past it ($30 per additional 1M events). Don't switch on "Web Analytics Plus" ($10/mo) unless you need it.
- Search terms and other URL query strings are stripped before anything is sent.

### Another Claude session works in this folder
- It pushes to `main` directly, sometimes while other work is in progress.
- It signs in to GitHub the same way you do (through your Mac's Keychain).

### Scheduled jobs are locked (fixed Nov 10, 2026)
- `/api/monitors/run` (every 6h) and `/api/digest` (Mondays) only run when called with `CRON_SECRET`, which Vercel's scheduler sends automatically. In production they refuse every call if the secret is ever missing.
- `CRON_SECRET` is a Secret in Vercel (Production). If you rotate it, just save the new value and redeploy.
- The Signal Board's "Run all now" uses its own signed-in route and runs only your own monitors.
- These routes also no longer run during builds. Before Nov 10, every production deploy sent a weekly-digest email (6 extra sends Nov 9–10).

### Parked: Compare (hidden 2026-11-13)
- Compare was removed from the top nav and from the Pro plan's feature list. The page (`/dashboard/compare`), its API and the old card/tray code are still in the project, just not linked.
- Why: it compares single platform communities (a subreddit, a hashtag), but the app now works in subcultures, and nothing could start a comparison.
- Plan to bring it back: rebuild it to compare 2–4 **subcultures**: tick boxes and a tray on the Library page, plus a "Compare with…" button on each subculture page. Use stored subculture data (language, psychographics, platforms, signals), so no extra Apify cost.
- When it returns: re-add the nav link in `components/nav-header.tsx` and "Compare" to the Pro features in `lib/plans.ts`.

### Open issue: Apify errors in the monitor job
- Production build logs show `Apify error 400` from the monitor snapshot job (the enricher code).
- Ask the session working on the enrichers to look into it.

---

## If a password or key ever leaks

Rotate it, then update every place that uses it:

| What | Rotate it in | Then update |
|---|---|---|
| Database password | Neon → culture pulse → branch → **Roles** → `neondb_owner` → Reset password (do **both** branches) | Vercel `DATABASE_URL` + `DIRECT_URL` (Production / Preview), then redeploy |
| GitHub token | GitHub → Fine-grained tokens → Regenerate | Paste at the next `git push` prompt |
| Anthropic API key | console.anthropic.com → API keys | Vercel `ANTHROPIC_API_KEY`, then redeploy |

**Note:** the live site can't reach its database between resetting the production password and redeploying, so do those steps back-to-back.

---

## Done on Nov 9, 2026 (for the record)
- Reset both database passwords after one leaked into a chat.
- Replaced the GitHub token that was stored in the git settings; the old token is deleted.
- Made `/api/status` admin-only, so it no longer shows part of the Anthropic key.
- Removed a saved permission rule that contained the database password.
