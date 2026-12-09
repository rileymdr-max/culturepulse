import { DEMO_EMAIL } from "@/lib/demo-policy";
import { prisma } from "@/lib/prisma";
import { enrichSubcultureWithSignals, recheckInstagramEngagement } from "@/lib/subculture-enricher";
import { computeAccelerationSignal, type SnapshotLike } from "@/lib/acceleration";
import { sendBreakoutAlert } from "@/lib/email";
import { getEffectivePlan, getPlan, isAdminEmail, nextMonitorRunAt } from "@/lib/plans";
import type { Monitor, Subculture } from "@prisma/client";
import type { TwitchCategory } from "@/lib/types/subculture";

/**
 * Simplified score for a single stream of engagement values (newest first).
 * Used by the weekly digest email to rank monitors without full platform breakdown.
 */
export function computeAccelerationScore(engagements: number[]): number {
  if (engagements.length < 2) return 0;
  const latest = engagements[0];
  const history = engagements.slice(1, 8);
  const avg = history.reduce((s, n) => s + n, 0) / history.length;
  if (avg === 0) return latest > 0 ? 50 : 0;
  const velocity = ((latest - avg) / avg) * 100;
  return Math.round(Math.min(100, Math.max(0, (velocity + 20) * 1.25)));
}

type MonitorWithSubculture = Monitor & { subculture: Subculture };

function buildSearchQuery(subculture: Subculture): string {
  const terms = subculture.keywords?.slice(0, 4) ?? [];
  return terms.length > 0 ? `${subculture.name} ${terms.join(" ")}` : subculture.name;
}

export async function runMonitor(monitor: MonitorWithSubculture): Promise<void> {
  const query = buildSearchQuery(monitor.subculture);
  // Instagram engagement comes from re-checking the posts the last run found
  // (see recheckInstagramEngagement); runs alongside the main scrape.
  const prevInstagram = monitor.platforms.includes("instagram")
    ? await prisma.monitorSnapshot.findFirst({
        where: { monitorId: monitor.id, platform: "instagram" },
        orderBy: { capturedAt: "desc" },
        select: { topPosts: true },
      })
    : null;
  const prevPosts = (Array.isArray(prevInstagram?.topPosts) ? prevInstagram.topPosts : [])
    .map((p) => p as { url?: string; postedAt?: string })
    .filter((p): p is { url: string; postedAt: string } => Boolean(p?.url && p?.postedAt))
    .slice(0, 20);

  // Twitch: keep tracking the categories the last run found, so the score
  // compares the same streams run to run (Claude only picks on the first run,
  // or again if the last run found nothing).
  const prevTwitch = monitor.platforms.includes("twitch")
    ? await prisma.monitorSnapshot.findFirst({
        where: { monitorId: monitor.id, platform: "twitch" },
        orderBy: { capturedAt: "desc" },
        select: { topPosts: true },
      })
    : null;
  const prevCategories = new Map<string, TwitchCategory>();
  for (const p of Array.isArray(prevTwitch?.topPosts) ? prevTwitch.topPosts : []) {
    const c = p as { category?: string; categorySpecific?: boolean };
    if (c?.category) prevCategories.set(c.category, { name: c.category, specific: Boolean(c.categorySpecific) });
  }

  // Only scrape the platforms this monitor tracks.
  const [signals, instagramEngagement] = await Promise.all([
    enrichSubcultureWithSignals(query, monitor.platforms, {
      twitchCategories: prevCategories.size ? Array.from(prevCategories.values()) : undefined,
    }),
    recheckInstagramEngagement(prevPosts),
  ]);

  const snapshotRows: Array<{
    monitorId: string;
    platform: string;
    postCount: number;
    engagement: number;
    topPosts: object;
  }> = [];
  const wants = (p: string) => monitor.platforms.includes(p);
  const add = (platform: string, postCount: number, engagement: number, topPosts: object[], maxPosts = 5) =>
    snapshotRows.push({
      monitorId: monitor.id,
      platform,
      postCount: Math.round(postCount),
      engagement: Math.min(2_147_483_647, Math.round(engagement)), // Int column
      topPosts: topPosts.slice(0, maxPosts),
    });

  if (signals.reddit && wants("reddit")) {
    const r = signals.reddit;
    add(
      "reddit",
      r.total_posts_found,
      r.communities.reduce((sum, c) => sum + c.engagement, 0),
      r.top_posts.map((p) => ({ title: p.title, url: p.url, score: p.score, comments: p.comments }))
    );
  }

  if (signals.twitter && wants("twitter")) {
    const t = signals.twitter;
    add(
      "twitter",
      t.tweets_found,
      t.total_engagement,
      t.top_tweets.map((p) => ({ title: p.text, url: p.url, score: p.engagement }))
    );
  }

  if (signals.tiktok && wants("tiktok")) {
    const t = signals.tiktok;
    add(
      "tiktok",
      t.videos_found,
      t.total_views,
      t.top_videos.map((v) => ({ title: v.caption, url: v.url, score: v.views }))
    );
  }

  if (signals.youtube && wants("youtube")) {
    const y = signals.youtube;
    add(
      "youtube",
      y.videos_found,
      y.total_views,
      y.top_videos.map((v) => ({ title: v.title, url: v.url, score: v.views }))
    );
  }

  if (signals.instagram && wants("instagram")) {
    const i = signals.instagram;
    // engagement = re-check of LAST run's posts (per post per day ×10), or -1
    // when there was nothing to re-check yet; -1 rows are left out of scoring.
    // topPosts keeps every post found (with postedAt) for the next re-check;
    // the board only shows the first 5.
    const byUrl = new Map(i.top_posts.map((p) => [p.url, p]));
    const posts = (i.recent_posts ?? []).map((r) => {
      const p = byUrl.get(r.url);
      return {
        title: p?.caption || (p?.owner ? `@${p.owner}` : "Instagram post"),
        url: r.url,
        score: p?.likes ?? 0,
        comments: p?.comments ?? 0,
        postedAt: r.posted_at,
      };
    });
    add("instagram", i.posts_found, instagramEngagement ?? -1, posts, 20);
  }

  if (signals.bluesky && wants("bluesky")) {
    const b = signals.bluesky;
    add(
      "bluesky",
      b.posts_found,
      b.total_engagement,
      b.top_posts.map((p) => ({ title: p.text, url: p.url, score: p.engagement }))
    );
  }

  if (signals.twitch && wants("twitch")) {
    // engagement = live viewers across the matched streams at run time.
    // Every category is saved on topPosts so the next run reuses it.
    const t = signals.twitch;
    const specific = new Map(t.categories.map((c) => [c.name, c.specific]));
    const posts = t.top_streams.map((s) => ({
      title: `${s.streamer}: ${s.title}`,
      url: s.url,
      score: s.viewers,
      category: s.category,
      categorySpecific: specific.get(s.category) ?? false,
    }));
    for (const c of t.categories) {
      if (!posts.some((p) => p.category === c.name)) {
        posts.push({ title: c.name, url: `https://www.twitch.tv/directory/category/${encodeURIComponent(c.name)}`, score: 0, category: c.name, categorySpecific: c.specific });
      }
    }
    add("twitch", t.streams_found, t.total_viewers, posts, 10);
  }

  if (signals.trends && wants("trends")) {
    // Trends has no posts: postCount holds search interest (0–100) so velocity
    // still tracks it, and topPosts holds related searches.
    const g = signals.trends;
    add(
      "trends",
      g.interest_score,
      g.interest_score,
      g.related_queries.map((q) => ({
        title: q,
        url: `https://trends.google.com/trends/explore?q=${encodeURIComponent(q)}`,
        score: 0,
      }))
    );
  }

  if (snapshotRows.length === 0) {
    // Still update lastRunAt so the cron doesn't retry immediately
    await prisma.monitor.update({
      where: { id: monitor.id },
      data: { lastRunAt: new Date() },
    });
    return;
  }

  await prisma.monitorSnapshot.createMany({ data: snapshotRows });

  // Compute acceleration from new + existing snapshots to detect breakouts
  const existing: SnapshotLike[] = await prisma.monitorSnapshot.findMany({
    where: { monitorId: monitor.id },
    select: { platform: true, postCount: true, engagement: true, capturedAt: true, topPosts: true },
    orderBy: { capturedAt: "desc" },
    take: 80, // ~10 runs across eight platforms
  });

  const signal = computeAccelerationSignal(existing);

  const shouldAlert =
    signal.isBreakout &&
    (monitor.lastBreakoutAlertAt === null ||
      Date.now() - new Date(monitor.lastBreakoutAlertAt).getTime() > 24 * 60 * 60 * 1000);

  await prisma.monitor.update({
    where: { id: monitor.id },
    data: {
      lastRunAt: new Date(),
      ...(shouldAlert ? { lastBreakoutAlertAt: new Date() } : {}),
    },
  });

  if (shouldAlert) {
    // Fire alert in background — a failed email must not fail the monitor run
    const user = await prisma.user.findUnique({
      where: { id: monitor.userId },
      select: { email: true, name: true, plan: true },
    });
    // Real-time breakout alerts are a Pro feature.
    if (user?.email && getPlan(getEffectivePlan(user.email, user.plan)).limits.breakoutAlerts) {
      const latestSnap = snapshotRows[0];
      const topPost = Array.isArray(latestSnap?.topPosts) && latestSnap.topPosts.length > 0
        ? (latestSnap.topPosts[0] as { title: string; url: string; score: number })
        : undefined;
      sendBreakoutAlert({
        toEmail: user.email,
        toName: user.name ?? "there",
        subcultureName: monitor.subculture.name,
        breakoutScore: signal.breakoutScore,
        platforms: monitor.platforms,
        topPost,
      }).catch((err) => console.error("[monitor-engine] breakout alert send failed:", err));
    }
  }
}

/** Max monitors scraped at once. Each runs up to 9 Apify actors, so 4 → ≤36 concurrent Apify runs. */
export const MONITOR_CONCURRENCY = 4;
/**
 * Stop starting new monitors after this long. A monitor takes at most ~105s
 * (TikTok actor 90s + 15s abort margin), so anything started before 180s
 * finishes inside the 300s function limit. Monitors not started are reported
 * as skipped and, being oldest by lastRunAt, go first next run.
 */
export const MONITOR_START_BUDGET_MS = 180_000;

export type MonitorRunResult = {
  monitorId: string;
  status: "ok" | "failed" | "skipped";
  error?: string;
  durationMs?: number;
};

export type MonitorRunSummary = {
  ran: number;
  failed: number;
  skipped: number;
  results: MonitorRunResult[];
};

/**
 * Runs monitors with a concurrency cap. One monitor failing never stops the
 * others; each gets its own result entry with status and error message.
 */
export async function runMonitors(
  monitors: MonitorWithSubculture[],
  {
    concurrency = MONITOR_CONCURRENCY,
    startBudgetMs = MONITOR_START_BUDGET_MS,
    logTag = "monitor-engine",
  }: { concurrency?: number; startBudgetMs?: number; logTag?: string } = {}
): Promise<MonitorRunSummary> {
  const startedAt = Date.now();
  const results: MonitorRunResult[] = new Array(monitors.length);
  let next = 0;

  async function worker() {
    while (next < monitors.length) {
      const i = next++;
      const monitor = monitors[i];
      if (Date.now() - startedAt > startBudgetMs) {
        results[i] = { monitorId: monitor.id, status: "skipped", error: "Time budget reached" };
        continue;
      }
      const t0 = Date.now();
      try {
        await runMonitor(monitor);
        results[i] = { monitorId: monitor.id, status: "ok", durationMs: Date.now() - t0 };
      } catch (err) {
        console.error(`[${logTag}] failed monitor ${monitor.id}:`, err);
        results[i] = {
          monitorId: monitor.id,
          status: "failed",
          error: err instanceof Error ? err.message : String(err),
          durationMs: Date.now() - t0,
        };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(concurrency, monitors.length)) }, worker)
  );

  const count = (s: MonitorRunResult["status"]) => results.filter((r) => r.status === s).length;
  const summary = { ran: count("ok"), failed: count("failed"), skipped: count("skipped"), results };
  console.log(
    `[${logTag}] ran=${summary.ran} failed=${summary.failed} skipped=${summary.skipped} ` +
      `in ${Math.round((Date.now() - startedAt) / 1000)}s`
  );
  return summary;
}

/**
 * Splits monitors into those due to run and those waiting, by each owner's
 * plan (Starter once a day, Pro twice, Studio and Enterprise 4×). Monitor
 * scraping is the biggest per-customer cost, so manual runs follow the same
 * rule as the scheduled ones. The admin account is never held back.
 */
export async function splitDueMonitors<T extends Monitor>(
  monitors: T[],
  now = new Date()
): Promise<{ due: T[]; waiting: { monitor: T; nextRunAt: Date }[] }> {
  const userIds = Array.from(new Set(monitors.map((m) => m.userId)));
  const users = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, plan: true } })
    : [];
  const byId = new Map(users.map((u) => [u.id, u]));

  const due: T[] = [];
  const waiting: { monitor: T; nextRunAt: Date }[] = [];
  for (const monitor of monitors) {
    const owner = byId.get(monitor.userId);
    if (!owner || isAdminEmail(owner.email)) {
      due.push(monitor);
      continue;
    }
    const nextRunAt = nextMonitorRunAt(monitor.lastRunAt, getEffectivePlan(owner.email, owner.plan));
    if (!nextRunAt || nextRunAt <= now) due.push(monitor);
    else waiting.push({ monitor, nextRunAt });
  }
  return { due, waiting };
}

export async function runAllActiveMonitors(): Promise<MonitorRunSummary & { waiting: number }> {
  const monitors = await prisma.monitor.findMany({
    // The demo account holds copies of another account's monitors; never run them.
    where: { status: "active", user: { email: { not: DEMO_EMAIL } } },
    include: { subculture: true },
    // Least recently run first, so anything skipped on a busy run goes first next time.
    orderBy: { lastRunAt: { sort: "asc", nulls: "first" } },
  });
  const { due, waiting } = await splitDueMonitors(monitors);
  const summary = await runMonitors(due, { logTag: "monitors/run" });
  return { ...summary, waiting: waiting.length };
}
