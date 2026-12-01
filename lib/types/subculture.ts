export interface SubcultureMoment {
  name: string;
  timing: string;
  description: string;
}

export interface SubcultureMediaSource {
  name: string;
  type: string;
  description: string;
}

export interface SubcultureIcon {
  name: string;
  role: string;
  sentiment: "revered" | "respected" | "controversial" | "villainized";
}

export interface SubculturePlatform {
  platform: string;
  engagement_level: "primary" | "secondary" | "minimal";
  content_formats: string[];
}

export interface SubculturePsychographics {
  hero: string;
  villain: string;
  core_values: string[];
  motivations: string[];
}

export interface SubcultureBrandFitSignals {
  fit_industries: string[];
  red_flags: string[];
}

// ─── Live signal data (real scraped, per platform) ────────────────────────────

export interface RedditPost {
  title: string;
  url: string;
  subreddit: string;
  score: number;
  comments: number;
}

export interface RedditCommunity {
  subreddit: string;
  posts_found: number;
  engagement: number;
  subscriber_count?: number;
}

export interface RedditSignal {
  communities: RedditCommunity[];
  top_posts: RedditPost[];
  total_posts_found: number;
  scraped_at: string;
}

export interface TikTokVideo {
  caption: string;
  url: string;
  views: number;
  likes: number;
  creator: string;
  creator_followers?: number;
}

export interface TikTokSignal {
  videos_found: number;
  top_videos: TikTokVideo[];
  top_hashtags: string[];
  total_views: number;
  scraped_at: string;
}

export interface TwitterPost {
  text: string;
  url: string;
  engagement: number;
  author?: string;
}

export interface TwitterSignal {
  tweets_found: number;
  top_tweets: TwitterPost[];
  total_engagement: number;
  scraped_at: string;
}

export interface YouTubeVideo {
  title: string;
  url: string;
  views: number;
  likes: number;
  channel: string;
  channel_subscribers?: number;
}

export interface YouTubeSignal {
  videos_found: number;
  top_videos: YouTubeVideo[];
  total_views: number;
  scraped_at: string;
}

export interface InstagramPost {
  caption?: string;
  url: string;
  likes: number;
  comments: number;
  owner?: string;
}

export interface InstagramSignal {
  posts_found: number;
  top_posts: InstagramPost[];
  top_hashtags: string[];
  total_likes: number;
  /** Posting rate on the hashtag, estimated from the newest posts' timestamps. */
  posts_per_day?: number;
  /** Every post found this run (url + when it was posted), saved so the next
   *  run can re-check how much engagement they earned. */
  recent_posts?: Array<{ url: string; posted_at: string }>;
  scraped_at: string;
}

export interface BlueskyPost {
  text: string;
  url: string;
  /** likes + 2 × (reposts + quotes) + replies, same weighting as X */
  engagement: number;
  author?: string;
}

export interface BlueskySignal {
  posts_found: number;
  top_posts: BlueskyPost[];
  total_engagement: number;
  /** Posts the search returned that Claude dropped as off-topic, adult or official. */
  removed?: number;
  scraped_at: string;
}

export interface TwitchStream {
  title: string;
  url: string;
  /** Live viewers when scraped */
  viewers: number;
  streamer: string;
  followers?: number;
  category: string;
}

/** A Twitch category; specific=false for broad ones ("Food & Drink") whose streams get a relevance check. */
export interface TwitchCategory {
  name: string;
  specific: boolean;
}

export interface TwitchSignal {
  /** Twitch categories (games or topics like "Retro") matched to this community that had live streams. */
  categories: TwitchCategory[];
  streams_found: number;
  /** Live viewers across the matched streams at the moment of the scrape (not a time window). */
  total_viewers: number;
  top_streams: TwitchStream[];
  scraped_at: string;
}

export interface TrendsSignal {
  interest_score: number;    // 0–100 current relative search volume
  trend: "rising" | "stable" | "declining";
  related_queries: string[];
  scraped_at: string;
}

export interface SubcultureSignalData {
  reddit?: RedditSignal;
  tiktok?: TikTokSignal;
  twitter?: TwitterSignal;
  youtube?: YouTubeSignal;
  instagram?: InstagramSignal;
  bluesky?: BlueskySignal;
  twitch?: TwitchSignal;
  trends?: TrendsSignal;
  enriched_at: string;
  /** Posts/videos are limited to this many days back (library + Discover). Unset on old scrapes and monitors. */
  window_days?: number;
  /** Library snapshots: where to look (fan subreddits, hashtags, phrases), saved so each refresh searches the same places. */
  search_plan?: SearchPlan;
  /** Library snapshots: posts by the show/brand/cast/press themselves, left out of every count above. */
  excluded?: { posts: number; accounts: string[] };
  /** Library snapshots: what fans said in the comments on those official/press posts. */
  audience_comments?: AudienceCommentThread[];
  /** Library snapshots: independent creators with the highest engagement, per platform (lib/creator-scan.ts). */
  creators?: CreatorsSnapshot;
}

export type CreatorPlatform = "tiktok" | "youtube" | "instagram" | "twitter";

export interface CreatorEntry {
  handle: string;
  name?: string;
  /** Profile / channel URL. */
  url: string;
  followers?: number;
  verified?: boolean;
  /** A few words on what they make, from Claude's topic check. */
  about?: string;
  /** Settled posts (2+ days old) in the window that the averages are based on. */
  posts: number;
  avg_views?: number;
  /** Likes + comments + shares/reposts per post. */
  avg_engagement: number;
  /** avg_engagement ÷ followers (0–1). */
  engagement_rate?: number;
  top_post?: { url: string; text: string; engagement: number };
  /** "profile" = from their own recent posts; "search" = only the posts our search found (profile scrape failed). */
  basis: "profile" | "search";
}

export interface CreatorsSnapshot {
  window_days: number;
  scanned_at: string;
  tiktok?: CreatorEntry[];
  youtube?: CreatorEntry[];
  instagram?: CreatorEntry[];
  twitter?: CreatorEntry[];
}

export interface SearchPlan {
  /** Fan-run subreddits, no "r/" (e.g. "vanderpumprules"). */
  subreddits: string[];
  reddit_queries: string[];
  /** Fan hashtags, no "#". */
  tiktok_hashtags: string[];
  tiktok_queries: string[];
  x_queries: string[];
  youtube_queries: string[];
  instagram_hashtags: string[];
  trends_term: string;
  /** Exact Twitch category names where this community streams; empty/absent = not on Twitch. Older plans lack it. */
  twitch_categories?: TwitchCategory[];
  /** Handles/names of the shows, brands, networks, teams, cast, talent and press outlets to leave out. */
  official_accounts: string[];
  created_at: string;
}

export interface AudienceCommentThread {
  platform: "tiktok" | "youtube" | "instagram" | "twitter";
  /** The official/press account whose post fans were commenting on. */
  on_account: string;
  on_url: string;
  comments: Array<{ text: string; likes: number; author?: string }>;
}

// ─── Profile (snake_case — matches tool output, maps to Prisma camelCase) ─────

export interface SubcultureProfile {
  name: string;
  slug: string;
  description: string;
  category: string;
  keywords: string[];
  vernacular: string[];
  categorical_behaviors: string[];
  moments: SubcultureMoment[];
  media_sources: SubcultureMediaSource[];
  icons: SubcultureIcon[];
  platforms: SubculturePlatform[];
  psychographics: SubculturePsychographics;
  adjacent_subcultures: string[];
  brand_fit_signals: SubcultureBrandFitSignals;
  signal_data?: SubcultureSignalData;
}
