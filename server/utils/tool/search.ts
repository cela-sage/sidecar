import type {
  DecisionResult,
  DmResult,
  SearchAnswer,
  SearchSegment,
  ThreadResult,
} from "../../../shared/types/search.ts";
import { andList, plural } from "../../../shared/utils/text.ts";
import { SearchTool } from "../../../shared/utils/tool/index.ts";
import { Search } from "../search/index.ts";
import { ToolRuns } from "./bind.ts";

const AGENT_LINE = 120;

const plain = (line: SearchSegment[]): string => line.map(({ text }) => text).join("");

const tagOf = (one: ThreadResult | DmResult): string => {
  if (one.byMeaning) return " · by meaning";
  if (one.kind === "dm") return " · direct message";
  return one.inReply ? " · in a reply" : "";
};

const decisionOf = ({ at, line, place, question, who }: DecisionResult, tag: string): string =>
  [
    `decision ${place.kind === "channel" ? `#${place.slug}` : place.key}  ${at.slice(0, 10)}  ${plain(question)}${tag}`,
    ...`${who}: ${plain(line)}`.split("\n").map((one) => `         ${one}`),
  ].join("\n");

const threadOf = (one: ThreadResult | DmResult): string => {
  const [slug, where] =
    one.kind === "dm" ? [one.slugs.join(" #"), `${one.who} to ${one.whom}`] : [one.slug, `${one.who} ${one.post}`];
  return `thread   #${slug}  ${where}${tagOf(one)}\n         ${plain(one.line)}`;
};

const STATE: Record<SearchAnswer["state"]["phase"], string[]> = {
  model: ["The search model is still coming down, so this searched words only"],
  reading: ["The index is still reading the history, so by meaning this found only a part of it"],
  "catching-up": ["The newest posts are still being read, so those were found by their words only"],
  failed: ["Search by meaning is off, so this searched words only"],
  ready: [],
};

const textOf = ({ agents, channels, closest, decisions, state, threads }: SearchAnswer): string => {
  const counts = [
    plural(agents.total, "agent"),
    plural(channels.total, "channel"),
    plural(decisions.total, "decision"),
    plural(threads.total, "thread"),
  ];
  return [
    ...STATE[state.phase],
    ...agents.rows.map(({ key, knows, line, name }) => {
      const where = knows ? ` · ${knows.posts} posts in #${knows.slug}` : "";
      return `agent    ${key}  ${name}  ${plain(line).slice(0, AGENT_LINE)}${where}`;
    }),
    ...channels.rows.map(
      ({ byMeaning, slug, title }) => `channel  #${slug}  ${title}${byMeaning ? " · by meaning" : ""}`,
    ),
    ...decisions.rows.map((one) => decisionOf(one, one.byMeaning ? " · by meaning" : "")),
    ...closest.map((one) => decisionOf(one, " · among the closest, may not fit")),
    ...threads.rows.map(threadOf),
    andList(counts),
  ].join("\n");
};

export const SearchRuns = ToolRuns.bind(SearchTool, {
  search: async ({ mode, words }) => textOf(await Search.query({ q: words, ...(mode ? { mode } : {}) })),
});
