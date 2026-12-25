import { orderBy, sortBy, union } from "es-toolkit";
import { gemoji, type Gemoji } from "gemoji";

export interface EmojiTab {
  id: string;
  label: string;
  emoji: Gemoji[];
}

const TABS: { id: string; label: string; from: string[] }[] = [
  { id: "people", label: "Smileys and people", from: ["Smileys & Emotion", "People & Body"] },
  { id: "nature", label: "Nature", from: ["Animals & Nature"] },
  { id: "food", label: "Food and drink", from: ["Food & Drink"] },
  { id: "travel", label: "Travel and places", from: ["Travel & Places"] },
  { id: "objects", label: "Objects", from: ["Activities", "Objects"] },
  { id: "symbols", label: "Symbols", from: ["Symbols"] },
  { id: "flags", label: "Flags", from: ["Flags"] },
];

const FREQUENT_DEFAULT = [
  "✅",
  "👀",
  "👍",
  "❓",
  "❌",
  "🎉",
  "🙏",
  "🚀",
  "🙌",
  "🔥",
  "💯",
  "👏",
  "🤔",
  "😅",
  "⏳",
  "🐛",
  "📌",
  "🧪",
];
const FREQUENT_MAX = 18;
const RESULTS_MAX = 90;

const byEmoji = new Map(gemoji.map((one) => [one.emoji, one]));

const tabs = (): EmojiTab[] =>
  TABS.map(({ id, label, from }) => ({ id, label, emoji: gemoji.filter((one) => from.includes(one.category)) }));

const frequent = (counts: Record<string, number>): Gemoji[] => {
  const used = orderBy(Object.entries(counts), [([, count]) => count], ["desc"]).map(([emoji]) => emoji);
  return union(used, FREQUENT_DEFAULT)
    .slice(0, FREQUENT_MAX)
    .flatMap((emoji) => byEmoji.get(emoji) ?? []);
};

const rankOf = (one: Gemoji, query: string): number => {
  if (one.names.some((name) => name === query)) return 0;
  if (one.names.some((name) => name.startsWith(query))) return 1;
  if (one.names.some((name) => name.includes(query))) return 2;
  return one.tags.some((tag) => tag.includes(query)) ? 3 : 4;
};

const search = (query: string): Gemoji[] => {
  const word = query.trim().toLowerCase().replace(/^:|:$/g, "");
  if (!word) return [];
  const found = gemoji
    .map((one) => ({ one, rank: rankOf(one, word) }))
    .filter(({ one, rank }) => rank < 4 || one.description.includes(word));
  return sortBy(found, ["rank"])
    .slice(0, RESULTS_MAX)
    .map(({ one }) => one);
};

export const EmojiGroups = { frequent, search, tabs };
