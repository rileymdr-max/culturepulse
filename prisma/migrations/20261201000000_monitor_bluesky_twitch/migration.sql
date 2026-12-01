-- Data-only migration: Bluesky and Twitch were added as monitor platforms on
-- 2026-12-01. Monitors that already track all six earlier platforms get the
-- two new ones too. Monitors with a hand-picked platform list are left alone.
UPDATE "Monitor"
SET "platforms" = "platforms" || ARRAY['bluesky', 'twitch']::TEXT[],
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "platforms" @> ARRAY['reddit', 'twitter', 'tiktok', 'youtube', 'instagram', 'trends']::TEXT[]
  AND NOT ("platforms" && ARRAY['bluesky', 'twitch']::TEXT[]);
