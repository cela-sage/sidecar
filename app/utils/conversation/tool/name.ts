import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { capital } from "../../text/label.ts";
import { OwnTool, type AimNames } from "./own.ts";

export interface ToolCalled {
  did: string;
  doing: string;
  what: string;
  target: string;
}

type Verb = [did: string, doing: string];

const READ: Verb = ["Read", "Reading"];
const SEARCHED: Verb = ["Searched", "Searching"];
const CHANGED: Verb = ["Changed", "Changing"];
const DELETED: Verb = ["Deleted", "Deleting"];
const USED: Verb = ["Used", "Using"];

const VERBS = new Map<string, Verb>([
  ["add", ["Added", "Adding"]],
  ["create", ["Created", "Creating"]],
  ["delete", DELETED],
  ["download", ["Downloaded", "Downloading"]],
  ["edit", CHANGED],
  ["fetch", READ],
  ["find", SEARCHED],
  ["get", READ],
  ["list", READ],
  ["open", ["Opened", "Opening"]],
  ["query", SEARCHED],
  ["read", READ],
  ["remove", DELETED],
  ["save", ["Saved", "Saving"]],
  ["search", SEARCHED],
  ["send", ["Sent", "Sending"]],
  ["show", READ],
  ["update", CHANGED],
  ["view", READ],
  ["write", ["Wrote", "Writing"]],
]);

const BRANDS = new Map(
  ["Atlassian", "Cloudflare", "Confluence", "Figma", "GitHub", "GitLab", "Gmail", "Google", "Jira", "Linear", "Loom"]
    .concat(["Notion", "Sentry", "Slack", "Stripe"])
    .map((name): [string, string] => [name.toLowerCase(), name]),
);

const PARTS = new Set(["attachments", "comments", "files", "labels", "replies", "reviews"]);
const HOW = new Set(["by", "for", "from", "using", "via", "with"]);

const IDENTIFIER = /^(?=.{16,}$)[0-9a-f]+(-[0-9a-f]+)+$/i;

const splitOf = (name: string): string[] =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter(Boolean);

const said = (words: string[]): string => words.map((word) => BRANDS.get(word) ?? word).join(" ");

const isMany = (word = ""): boolean => /[^s]s$/.test(word);

const oneOf = (words: string[]): string => `${/^[aeiou]/i.test(words[0] ?? "") ? "an" : "a"} ${said(words)}`;

const thingOf = (words: string[]): string => {
  const last = words.at(-1) ?? "";
  if (PARTS.has(last) && words.length > 1) return `the ${last} on ${oneOf(words.slice(0, -1))}`;
  return isMany(last) ? `the ${said(words)}` : oneOf(words);
};

type Named = Omit<ToolCalled, "target">;

const foreign = (tool: string): Named => {
  const [server = "", ...rest] = tool.slice("mcp__".length).split("__");
  const owner = IDENTIFIER.test(server) ? [] : splitOf(server.replace(/^claude_ai_/, ""));
  const from = said(owner);
  const named = splitOf(rest.join("_"));
  const [first = "", ...after] = named.length > 1 && named[0] === owner[0] ? named.slice(1) : named;
  const verb = VERBS.get(first);
  if (!verb) {
    const [did, doing] = USED;
    return { did, doing, what: [capital(from), said([first, ...after].filter(Boolean))].filter(Boolean).join(": ") };
  }
  const [did, doing] = verb;
  const how = after.findIndex((word) => HOW.has(word));
  const words = how < 0 ? after : after.slice(0, how);
  if (!words.length) return { did, doing, what: capital(from) };
  const [brand] = owner;
  const isNamed = words.some((word) => BRANDS.has(word)) || !brand || !BRANDS.has(brand);
  return { did, doing, what: thingOf(isNamed ? words : [brand, ...words]) };
};

const of = (turn: ConversationTurn, names: AimNames): ToolCalled | undefined => {
  const { arg = "", tool = "" } = turn;
  const own = OwnTool.of(turn, names);
  if (own || !tool.startsWith("mcp__")) return own;
  const { what, ...verbs } = foreign(tool);
  return { ...verbs, what: what || arg, target: [what, arg].filter(Boolean).join(": ") };
};

export const ToolName = { of };
