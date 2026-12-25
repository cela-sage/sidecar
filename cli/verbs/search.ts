import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import type { DmResult, SearchAnswer, SearchSegment, ThreadResult } from "../../shared/types/search.ts";
import { SearchMode } from "../../shared/types/search.ts";
import { filled } from "../../shared/utils/filled.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar search "<words>" [in:#channel] [from:@name] [--mode both|words|meaning] [--json]
       sidecar search --rebuild`;

const Answer = z.custom<SearchAnswer>();

const plain = (line: SearchSegment[]): string => line.map((one) => one.text).join("");

const tagOf = (one: ThreadResult | DmResult): string => {
  if (one.kind === "dm") return " · direct message";
  return one.inReply ? " · in a reply" : "";
};

const STATE: Record<SearchAnswer["state"]["phase"], (state: SearchAnswer["state"]) => string> = {
  model: () => "the search model is still coming down, so this searched words only",
  reading: () => "the index is still reading the history, so this searched words only",
  failed: () => "search by meaning is off, so this searched words only",
  ready: () => "",
};

const print = (answer: SearchAnswer): void => {
  const note = STATE[answer.state.phase](answer.state);
  if (note) console.error(note);
  const { agents, channels, threads, ms } = answer;
  for (const one of agents.rows) {
    const knows = one.knows ? ` · ${one.knows.posts} posts in #${one.knows.slug}` : "";
    console.log(`agent    ${one.key}  ${one.name}  ${plain(one.line).slice(0, 120)}${knows}`);
  }
  for (const one of channels.rows) console.log(`channel  #${one.slug}  ${one.title}`);
  for (const one of threads.rows) {
    const tag = tagOf(one);
    const where = one.kind === "dm" ? `${one.who} to ${one.whom}` : `${one.who} ${one.post}`;
    const slug = one.kind === "dm" ? one.slugs.join(" #") : one.slug;
    console.log(`thread   #${slug}  ${where}${one.byMeaning ? " · by meaning" : tag}\n         ${plain(one.line)}`);
  }
  console.error(`${agents.total} agents, ${channels.total} channels, ${threads.total} threads in ${ms.toFixed(0)} ms`);
};

const search = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { json: { type: "boolean" }, rebuild: { type: "boolean" }, mode: { type: "string" } },
  });
  if (values.rebuild) {
    await ServerCall.post({
      address: ServerCall.loopback,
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
    address: ServerCall.loopback,
    path: "/api/search",
    body: { q, ...filled({ mode: mode.data }) },
    reply: Answer,
  });
  if (values.json) console.log(JSON.stringify(answer));
  else print(answer);
  return 0;
};

const run = (args: string[]): Promise<number> =>
  search(args).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const SearchCommand = { run };
