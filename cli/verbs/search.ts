import z from "zod";
import type { DecisionResult, DmResult, SearchAnswer, SearchSegment, ThreadResult } from "../../shared/types/search.ts";
import { SearchMode } from "../../shared/types/search.ts";
import { filled } from "../../shared/utils/filled.ts";
import { andList, plural } from "../../shared/utils/text.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar search "<words>" [in:#channel] [from:@name] [--mode both|words|meaning] [--json]
       sidecar search --rebuild`;

const Answer = z.custom<SearchAnswer>();

const plain = (line: SearchSegment[]): string => line.map((one) => one.text).join("");

const tagOf = (one: ThreadResult | DmResult): string => {
  if (one.kind === "dm") return " · direct message";
  return one.inReply ? " · in a reply" : "";
};

const decisionText = ({ at, line, question, slug, who }: DecisionResult, tag: string): string =>
  [
    `decision #${slug}  ${at.slice(0, 10)}  ${plain(question)}${tag}`,
    ...`${who}: ${plain(line)}`.split("\n").map((one) => `         ${one}`),
  ].join("\n");

const STATE: Record<SearchAnswer["state"]["phase"], (state: SearchAnswer["state"]) => string> = {
  model: () => "the search model is still coming down, so this searched words only",
  reading: () => "the index is still reading the history, so this searched words only",
  failed: () => "search by meaning is off, so this searched words only",
  ready: () => "",
};

const print = (answer: SearchAnswer): void => {
  const note = STATE[answer.state.phase](answer.state);
  if (note) console.error(note);
  const { agents, channels, closest, decisions, threads, ms } = answer;
  for (const one of agents.rows) {
    const knows = one.knows ? ` · ${one.knows.posts} posts in #${one.knows.slug}` : "";
    console.log(`agent    ${one.key}  ${one.name}  ${plain(one.line).slice(0, 120)}${knows}`);
  }
  for (const one of channels.rows)
    console.log(`channel  #${one.slug}  ${one.title}${one.byMeaning ? " · by meaning" : ""}`);
  for (const one of decisions.rows) console.log(decisionText(one, one.byMeaning ? " · by meaning" : ""));
  for (const one of closest) console.log(decisionText(one, " · among the closest, may not fit"));
  for (const one of threads.rows) {
    const tag = tagOf(one);
    const where = one.kind === "dm" ? `${one.who} to ${one.whom}` : `${one.who} ${one.post}`;
    const slug = one.kind === "dm" ? one.slugs.join(" #") : one.slug;
    console.log(`thread   #${slug}  ${where}${one.byMeaning ? " · by meaning" : tag}\n         ${plain(one.line)}`);
  }
  const counts = [
    plural(agents.total, "agent"),
    plural(channels.total, "channel"),
    plural(decisions.total, "decision"),
    plural(threads.total, "thread"),
  ];
  console.error(`${andList(counts)} in ${ms.toFixed(0)} ms`);
};

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { text: ["mode"], switches: ["json", "rebuild"] });
  if (values.rebuild) {
    await ServerCall.post({
      path: "/api/search/rebuild",
      body: {},
      reply: z.unknown(),
      isOnce: true,
    });
    console.log("rebuilt the search index");
    return 0;
  }
  const q = positionals.join(" ").trim();
  const mode = z.enum(SearchMode).optional().safeParse(values.mode);
  if (!q || !mode.success) return (console.error(USAGE), 2);
  const answer = await ServerCall.post({
    path: "/api/search",
    body: { q, ...filled({ mode: mode.data }) },
    reply: Answer,
  });
  if (values.json) console.log(JSON.stringify(answer));
  else print(answer);
  return 0;
};

export const SearchCommand = { run };
