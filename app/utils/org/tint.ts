export const TINTS = ["violet", "amber", "sky", "lime", "pink", "teal", "iris"] as const;
export type Tint = (typeof TINTS)[number] | "slate";

// Contracts and subagent records name terminal colours, and each takes the nearest of Ink's agent hues.
const NAMED: Record<string, Tint> = {
  amber: "amber",
  blue: "sky",
  brown: "amber",
  cyan: "teal",
  gray: "slate",
  green: "lime",
  grey: "slate",
  indigo: "iris",
  iris: "iris",
  lime: "lime",
  magenta: "pink",
  orange: "amber",
  pink: "pink",
  purple: "violet",
  red: "pink",
  sky: "sky",
  teal: "teal",
  violet: "violet",
  white: "slate",
  yellow: "amber",
};

const fromKey = (key: string): Tint => {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length] ?? "violet";
};

export const tintOf = (color: string | undefined, key: string): Tint => {
  return (color && NAMED[color.toLowerCase()]) || fromKey(key);
};
