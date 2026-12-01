/**
 * Top creators per platform for a library profile.
 *
 *   1. Find: a dedicated search on TikTok, YouTube, Instagram and X over the
 *      last 90 days (Instagram uses "popular reels", whose likes have settled,
 *      not the hashtag feed of minutes-old posts).
 *   2. Leave out the subject itself and press (same check as the snapshot).
 *   3. Shortlist the 8 biggest accounts per platform, then scrape each one's
 *      own profile: follower count + their recent posts.
 *   4. Claude checks each creator really posts about the subculture.
 *   5. Rank by average engagement per post (likes + comments + shares),
 *      counting only posts at least 2 days old so the numbers have settled.
 *
 * Reddit is left out: posters there have no follower counts or profiles to
 * rank. Used by lib/subculture-refresh.ts (`npm run refresh:subcultures`).
 */
import Anthropic from "@anthropic-ai/sdk";
import { runActor } from "./apify";
import { cleanStrings, withinWindow } from "./subculture-enricher";
import {
  findOfficialAccounts, instagramItem, isoDay, num, safe, tiktokItem, xItem, youtubeItem, type Item,
} from "./fan-snapshot";
import type { CreatorEntry, CreatorPlatform, CreatorsSnapshot, SearchPlan, SubcultureProfile } from "./types/subculture";

export const CREATOR_WINDOW_DAYS = 90;
const SHORTLIST = 8;     // accounts per platform whose profiles we scrape
const SHOW = 5;          // creators kept per platform
const SETTLE_DAYS = 2;   // posts younger than this are still gaining likes

const PLATFORMS: CreatorPlatform[] = ["tiktok", "youtube", "instagram", "twitter"];
const key = (i: { platform: string; handle: string }) => `${i.platform}:${i.handle.toLowerCase()}`;
const engagement = (i: Item) => i.likes + i.comments + i.shares;

/* eslint-disable @typescript-eslint/no-explicit-any */

// ─── 1. Find ──────────────────────────────────────────────────────────────────

async function discover(plan: SearchPlan, days: number): Promise<Item[]> {
  const ttQueries = [...plan.tiktok_queries, ...plan.tiktok_hashtags.slice(0, 1)].slice(0, 3);
  // Instagram's search rejects punctuation ("D&D", "chili-head", "women's"), so swap it for spaces.
  const igClean = (t?: string) => (t ?? "").replace(/[!?.,:;\-+=*&%$#@/\\~^|<>()[\]{}"'`’]/g, " ").replace(/\s+/g, " ").trim();
  const igTerms = [igClean(plan.instagram_hashtags[0]), igClean(plan.tiktok_queries[0] ?? plan.youtube_queries[0])].filter(Boolean);

  const [tt, yt, ig, x] = await Promise.all([
    ttQueries.length ? safe<any>("creators: tiktok search", () => runActor("clockworks/tiktok-scraper", {
      searchQueries: ttQueries, searchSection: "/video", resultsPerPage: 20,
      videoSearchDateFilter: days <= 90 ? "LAST_3_MONTHS" : "LAST_6_MONTHS",
      shouldDownloadVideos: false, shouldDownloadCovers: false,
    }, 180, 1024)) : [],
    plan.youtube_queries.length ? safe<any>("creators: youtube search", () => runActor("streamers/youtube-scraper", {
      searchQueries: plan.youtube_queries, maxResults: 20, sortingOrder: "relevance", dateFilter: "year",
    }, 150)) : [],
    igTerms.length ? safe<any>("creators: instagram popular", () => runActor("apify/instagram-search-scraper", {
      search: igTerms.join(", "), searchType: "popular", searchLimit: 30,
    }, 150)) : [],
    plan.x_queries.length ? safe<any>("creators: x search", () => runActor("apidojo/tweet-scraper", {
      searchTerms: plan.x_queries, maxItems: 100, sort: "Top", tweetLanguage: "en", start: isoDay(days),
    }, 120)) : [],
  ]);

  return [
    ...tt.filter((v) => v.webVideoUrl).map(tiktokItem),
    // Popular videos from the past year still show who makes content here;
    // their recent engagement comes from the profile scrape.
    ...yt.filter((v) => v.title && v.url?.includes("watch")).map(youtubeItem),
    ...ig.filter((p) => p.url && p.ownerUsername).map(instagramItem),
    ...x.filter((t) => t.url && (t.author || t.tweetBy)).map(xItem),
  ].filter((i) => i.handle);
}

// ─── 3. Profile scrape ────────────────────────────────────────────────────────

interface Profile {
  handle: string;
  name?: string;
  url: string;
  followers?: number;
  verified?: boolean;
  bio?: string;
  posts: Item[];
}

async function scrapeProfiles(platform: CreatorPlatform, picks: Item[]): Promise<Map<string, Profile>> {
  const out = new Map<string, Profile>();
  if (!picks.length) return out;
  const put = (p: Profile) => out.set(key({ platform, handle: p.handle }), p);

  if (platform === "tiktok") {
    const raw = await safe<any>("creators: tiktok profiles", () => runActor("clockworks/tiktok-scraper", {
      profiles: picks.map((p) => p.handle), resultsPerPage: 12, profileSorting: "latest",
      excludePinnedPosts: true, shouldDownloadVideos: false, shouldDownloadCovers: false,
    }, 180, 1024));
    for (const p of picks) {
      const posts = raw.filter((v) => v.webVideoUrl && String(v.authorMeta?.name ?? "").toLowerCase() === p.handle.toLowerCase()).map(tiktokItem);
      if (!posts.length) continue;
      const a = raw.find((v) => String(v.authorMeta?.name ?? "").toLowerCase() === p.handle.toLowerCase())?.authorMeta ?? {};
      put({ handle: p.handle, name: a.nickName, url: `https://www.tiktok.com/@${p.handle}`, followers: num(a.fans) || p.followers,
        verified: a.verified, bio: String(a.signature ?? "").slice(0, 160), posts });
    }
  }

  if (platform === "youtube") {
    const withUrl = picks.filter((p) => p.profileUrl);
    const raw = withUrl.length ? await safe<any>("creators: youtube channels", () => runActor("streamers/youtube-scraper", {
      startUrls: withUrl.map((p) => ({ url: p.profileUrl })), maxResults: 10, maxResultsShorts: 0, maxResultStreams: 0, sortVideosBy: "NEWEST",
    }, 180)) : [];
    for (const p of withUrl) {
      const mine = raw.filter((v) => v.url?.includes("watch") && (v.channelName === p.handle || v.channelUrl === p.profileUrl));
      if (!mine.length) continue;
      put({ handle: p.handle, name: p.handle, url: p.profileUrl!, followers: num(mine[0].numberOfSubscribers) || p.followers,
        verified: mine[0].isChannelVerified, bio: String(mine[0].channelDescription ?? "").slice(0, 160), posts: mine.map(youtubeItem) });
    }
  }

  if (platform === "instagram") {
    // "details" returns followers + the latest 12 posts in one result per profile.
    const raw = await safe<any>("creators: instagram profiles", () => runActor("apify/instagram-scraper", {
      resultsType: "details", directUrls: picks.map((p) => `https://www.instagram.com/${p.handle}/`),
    }, 150));
    for (const d of raw) {
      if (!d.username || d.private) continue;
      const posts = (d.latestPosts ?? []).filter((x: any) => x.url && !x.isPinned)
        .map((x: any) => instagramItem({ ...x, ownerUsername: d.username, ownerFullName: d.fullName }));
      put({ handle: d.username, name: d.fullName, url: `https://www.instagram.com/${d.username}/`, followers: num(d.followersCount),
        verified: d.verified, bio: String(d.biography ?? "").slice(0, 160), posts });
    }
  }

  if (platform === "twitter") {
    const raw = await safe<any>("creators: x timelines", () => runActor("apidojo/tweet-scraper", {
      searchTerms: picks.map((p) => `from:${p.handle} -filter:replies -filter:retweets`),
      maxItems: 20 * picks.length, sort: "Latest", start: isoDay(CREATOR_WINDOW_DAYS),
    }, 150));
    const items = raw.filter((t) => t.url && (t.author || t.tweetBy)).map(xItem);
    for (const p of picks) {
      const posts = items.filter((t) => t.handle.toLowerCase() === p.handle.toLowerCase());
      if (!posts.length) continue;
      put({ handle: posts[0].handle, name: posts[0].displayName, url: `https://x.com/${posts[0].handle}`,
        followers: posts[0].followers ?? p.followers, verified: posts[0].verified, bio: posts[0].label, posts });
    }
  }
  return out;
}

// ─── 4. Topic check ───────────────────────────────────────────────────────────

const TOPIC_TOOL = {
  name: "save_creator_check",
  description: "Say which creators really make content about this subculture",
  input_schema: {
    type: "object" as const,
    additionalProperties: false,
    required: ["creators"],
    properties: {
      creators: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["key", "keep", "about"],
          properties: {
            key: { type: "string" },
            keep: { type: "boolean", description: "True if they regularly post about this subculture and are an independent creator (not the subject itself, a brand or press)" },
            about: { type: "string", description: "Up to 8 words on what they make, e.g. 'Sourdough tutorials and bake-alongs'" },
          },
        },
      },
    },
  },
};

async function topicCheck(subculture: string, cands: Array<{ key: string; profile: Profile }>): Promise<Map<string, { keep: boolean; about: string }>> {
  const out = new Map<string, { keep: boolean; about: string }>();
  if (!cands.length) return out;
  const rows = cands.map(({ key: k, profile: p }) => [
    `key=${k}`,
    p.name ? `name=${p.name}` : "",
    p.followers ? `followers=${p.followers}` : "",
    p.bio ? `bio=${p.bio.replace(/\s+/g, " ")}` : "",
    `recent posts: ${p.posts.slice(0, 6).map((i) => `"${i.text.replace(/\s+/g, " ").slice(0, 80)}"`).join(" / ")}`,
  ].filter(Boolean).join(" | "));
  try {
    const res = await new Anthropic().messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 4000,
      system: `You vet social media creators for a marketing tool that lists the top creators in the "${subculture}" subculture.
Keep a creator if a good share of their recent posts are about ${subculture} (it can be one of several topics they cover).
Drop: accounts that only matched a search word once; the subject itself (the shows, brands, teams, cast, talent, athletes); companies; press and news outlets; meme/repost aggregators with no original content.
For each, write up to 8 plain words on what they make. Call save_creator_check with every key.`,
      tools: [TOPIC_TOOL],
      messages: [{ role: "user", content: cleanStrings(rows.join("\n")) }],
    });
    const use = res.content.find((b) => b.type === "tool_use");
    const list = use && use.type === "tool_use" ? ((use.input as { creators?: any[] }).creators ?? []) : [];
    for (const c of list) if (c?.key) out.set(String(c.key), { keep: !!c.keep, about: String(c.about ?? "").slice(0, 80) });
  } catch (err) {
    // Without the check we still have the official/press filter; keep everyone.
    console.warn("[creator-scan] topic check failed; keeping all:", String(err).slice(0, 200));
    for (const c of cands) out.set(c.key, { keep: true, about: "" });
  }
  return out;
}

// ─── 5. Rank ──────────────────────────────────────────────────────────────────

function toEntry(p: Profile, basis: CreatorEntry["basis"], about?: string): CreatorEntry | undefined {
  const settledBefore = Date.now() - SETTLE_DAYS * 86_400_000;
  const settled = p.posts.filter((i) =>
    withinWindow(i.postedAt, CREATOR_WINDOW_DAYS) && Date.parse(i.postedAt!) <= settledBefore);
  if (!settled.length) return undefined;
  const avg = (f: (i: Item) => number) => Math.round(settled.reduce((s, i) => s + f(i), 0) / settled.length);
  const avgEng = avg(engagement);
  const avgViews = avg((i) => i.views);
  const best = [...settled].sort((a, b) => engagement(b) - engagement(a))[0];
  return {
    handle: p.handle, name: p.name && p.name !== p.handle ? p.name : undefined, url: p.url,
    followers: p.followers || undefined, verified: p.verified || undefined, about: about || undefined,
    posts: settled.length,
    avg_views: avgViews > 0 ? avgViews : undefined,
    avg_engagement: avgEng,
    engagement_rate: p.followers ? Math.round((avgEng / p.followers) * 10_000) / 10_000 : undefined,
    top_post: { url: best.url, text: best.text.replace(/\s+/g, " ").slice(0, 140), engagement: engagement(best) },
    basis,
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export async function scanCreators(profile: SubcultureProfile, plan: SearchPlan): Promise<CreatorsSnapshot | undefined> {
  const found = await discover(plan, CREATOR_WINDOW_DAYS);
  const { official, offTopic } = await findOfficialAccounts(profile.name, plan, found);
  const drop = (i: Item) => official.has(`${i.platform}:${i.handle}`) || offTopic.has(`${i.platform}:${i.handle}`);
  const pool = found.filter((i) => !drop(i));

  // Shortlist: total engagement across the posts we found, per account.
  const byAccount = new Map<string, Item[]>();
  for (const i of pool) byAccount.set(key(i), [...(byAccount.get(key(i)) ?? []), i]);
  const shortlist = (platform: CreatorPlatform) => Array.from(byAccount.values())
    .filter((list) => list[0].platform === platform)
    .map((list) => {
      const seen = new Set<string>();
      const posts = list.filter((i) => !seen.has(i.url) && seen.add(i.url));
      return { first: posts[0], posts, total: posts.reduce((s, i) => s + engagement(i) + i.views / 100, 0) };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, SHORTLIST);

  const picks = Object.fromEntries(PLATFORMS.map((p) => [p, shortlist(p)])) as Record<CreatorPlatform, ReturnType<typeof shortlist>>;
  const scraped = await Promise.all(PLATFORMS.map((p) => scrapeProfiles(p, picks[p].map((x) => x.first))));

  // Profile scrape where it worked; otherwise fall back to the posts we found.
  const cands: Array<{ key: string; platform: CreatorPlatform; profile: Profile; basis: CreatorEntry["basis"] }> = [];
  PLATFORMS.forEach((platform, idx) => {
    for (const pick of picks[platform]) {
      const k = key(pick.first);
      const prof = scraped[idx].get(k);
      if (prof) { cands.push({ key: k, platform, profile: prof, basis: "profile" }); continue; }
      const f = pick.first;
      cands.push({ key: k, platform, basis: "search", profile: {
        handle: f.handle, name: f.displayName, url: f.profileUrl ?? f.url, followers: f.followers, verified: f.verified, bio: f.label, posts: pick.posts,
      } });
    }
  });

  const checks = await topicCheck(profile.name, cands);
  const result: CreatorsSnapshot = { window_days: CREATOR_WINDOW_DAYS, scanned_at: new Date().toISOString() };
  for (const platform of PLATFORMS) {
    const entries = cands
      .filter((c) => c.platform === platform && checks.get(c.key)?.keep !== false)
      .map((c) => toEntry(c.profile, c.basis, checks.get(c.key)?.about))
      .filter((e): e is CreatorEntry => !!e)
      .sort((a, b) => b.avg_engagement - a.avg_engagement)
      .slice(0, SHOW);
    if (entries.length) result[platform] = entries;
  }
  return PLATFORMS.some((p) => result[p]) ? cleanStrings(result) : undefined;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
