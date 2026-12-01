/**
 * Small Claude checks used by the Bluesky and Twitch scrapers.
 *
 *   - filterRelevant: Bluesky keyword search is loose ("home coffee" matches
 *     "working from home … coffee break") and can return adult posts. Claude
 *     keeps only posts that are actually about the community.
 *   - pickTwitchCategories: Twitch is searched by category (a game, or topics
 *     like "Retro" or "Food & Drink"), not free text. Claude picks the
 *     categories that fit, or none when the community doesn't stream on Twitch.
 */
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-sonnet-5-5";

const ADULT = /\b(nsfw|porn|onlyfans|abdl|diaper(boy|girl)?|nude|nudes|fetish|hentai|xxx|18\+)\b/i;

/** Returns the indexes of the items to keep. Falls back to a word match if Claude is unavailable. */
export async function filterRelevant(
  topic: string,
  items: Array<{ text: string; author?: string }>,
  opts: { kind: string; exclude?: string[] } = { kind: "posts" }
): Promise<number[]> {
  if (!items.length) return [];
  const rows = items.map((it, i) =>
    `${i} | ${it.author ? `@${it.author} | ` : ""}${it.text.replace(/\s+/g, " ").slice(0, 220)}`
  );
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      system: `You screen social media ${opts.kind} for a marketing intelligence tool that tracks the community "${topic}".
Keep an item only if it is clearly about that community, its interest, products, scene or members. Drop items that just happen to contain the search words.
Always drop sexual, adult or fetish content, spam, and crypto/giveaway bots.${opts.exclude?.length ? `\nAlso drop posts by these official/brand/press accounts: ${opts.exclude.join(", ")}.` : ""}
Call keep_items with the numbers of the items to keep (an empty list if none fit).`,
      tools: [{
        name: "keep_items",
        description: "Save which items to keep",
        strict: true,
        input_schema: {
          type: "object",
          additionalProperties: false,
          required: ["keep"],
          properties: { keep: { type: "array", items: { type: "integer" } } },
        },
      }],
      messages: [{ role: "user", content: rows.join("\n") }],
    });
    const use = res.content.find((b) => b.type === "tool_use");
    if (use && use.type === "tool_use") {
      const keep = (use.input as { keep?: unknown }).keep;
      if (Array.isArray(keep)) {
        return Array.from(new Set(keep.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < items.length)))
          .filter((i) => !ADULT.test(items[i].text));
      }
    }
    throw new Error(`no keep_items call (stop_reason ${res.stop_reason})`);
  } catch (err) {
    console.warn(`[platform-checks] relevance check failed for "${topic}"; using word match:`, String(err).slice(0, 200));
    const words = topic.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    return items
      .map((it, i) => ({ t: it.text.toLowerCase(), i }))
      .filter(({ t }) => !ADULT.test(t) && words.every((w) => t.includes(w)))
      .map(({ i }) => i);
  }
}

import type { TwitchCategory } from "@/lib/types/subculture";
export type TwitchCategoryPick = TwitchCategory;

/** Up to 2 Twitch categories for a community, or [] when Twitch isn't a real home for it. */
export async function pickTwitchCategories(topic: string, description?: string): Promise<TwitchCategoryPick[]> {
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 1000,
      output_config: { effort: "low" },
      system: `You map communities to Twitch categories for a marketing intelligence tool.
Twitch is organised by category: each game has one (e.g. "Minecraft", "Pokémon Trading Card Game Live", "EA Sports FC 26"), plus non-game categories such as "Retro", "Music", "Art", "Food & Drink", "Makers & Crafting", "Sports", "Travel & Outdoors", "Science & Technology", "Fitness & Health", "Talk Shows & Podcasts", "Special Events", "ASMR".
Name up to 2 categories, spelled exactly as on Twitch, where this community's live streams actually happen. Mark specific=true when the whole category is about this community (usually a game), false for broad categories that also hold unrelated streams.
Never use "Just Chatting". Return an empty list when Twitch is not a meaningful place for this community; most non-gaming communities should get an empty list or one broad category at most.
Call save_categories.`,
      tools: [{
        name: "save_categories",
        description: "Save the matching Twitch categories",
        strict: true,
        input_schema: {
          type: "object",
          additionalProperties: false,
          required: ["categories"],
          properties: {
            categories: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["name", "specific"],
                properties: { name: { type: "string" }, specific: { type: "boolean" } },
              },
            },
          },
        },
      }],
      messages: [{ role: "user", content: `Community: ${topic}${description ? `\nAbout it: ${description.slice(0, 400)}` : ""}` }],
    });
    const use = res.content.find((b) => b.type === "tool_use");
    const cats = use && use.type === "tool_use" ? (use.input as { categories?: TwitchCategoryPick[] }).categories : undefined;
    return (cats ?? [])
      .filter((c) => c?.name && !/^just chatting$/i.test(c.name.trim()))
      .slice(0, 2)
      .map((c) => ({ name: c.name.trim(), specific: Boolean(c.specific) }));
  } catch (err) {
    console.warn(`[platform-checks] Twitch category pick failed for "${topic}":`, String(err).slice(0, 200));
    return [];
  }
}
