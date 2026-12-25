import { realpathSync } from "node:fs";
import { basename, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import z from "zod";
import { ArtifactLists } from "../../../lib/artifact/list.ts";
import { isFile } from "../../../lib/file.ts";
import { expandHome } from "../../../lib/sidecar/paths.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Tracked } from "../tracked.ts";
import { findRecord, openRecord, recordPath } from "../web/records.ts";
import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import { FileKind } from "../../../shared/utils/file.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { artifactsOf } from "../artifact/list.ts";
import { conversationOf, type ConversationTurn } from "../conversation/turn/chat.ts";
import { isKey } from "../conversation/list/paths.ts";
import { transcriptOf, type TranscriptRef } from "../conversation/list/transcripts.ts";

const FENCED = /```[\s\S]*?(?:```|$)/g;
const INLINE = /`[^`\n]*`/g;
const WEB = /https?:\/\/[^\s<>"'`\]]+/gi;
const TRAILING = /[.,;:!?*_]+$/;
const BREAK = /[\s`*()<>[\]"']+/;
const AT_LINE = /(?::\d+)+$|#.*$/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const WEB_TOOLS = new Set(["WebFetch", "WebSearch"]);

export interface LinkAdoption {
  key: string;
  /** Said just now, so it is announced the way a new page is; a catch-up on older turns lands quietly. */
  isLive?: boolean;
  /** How far into the transcript every turn is adopted. */
  offset: number;
  turns: ConversationTurn[];
}

export type LinkCatchUp = Pick<TranscriptRef, "key" | "path">;

interface Ledger {
  isResearch?: boolean;
  links: string[];
  offset: number;
  reply?: string;
}

interface SitePlacing {
  held: string[];
  href: string;
  isLive: boolean;
  key: string;
}

interface FilePlacing {
  isLive: boolean;
  key: string;
  path: string;
}

const count = (text: string, char: string): number => text.split(char).length - 1;

// A markdown link's closing paren rides along on the match, while one the address itself opened stays.
const trimmed = (match: string): string => {
  let url = match.replace(TRAILING, "");
  while (url.endsWith(")") && count(url, "(") < count(url, ")")) url = url.slice(0, -1).replace(TRAILING, "");
  return url;
};

const addressesIn = (text: string): string[] => {
  const out = new Set<string>();
  for (const [match] of text.matchAll(WEB)) {
    const url = trimmed(match);
    if (URL.canParse(url)) out.add(new URL(url).href);
  }
  return [...out];
};

const linksOf = (text: string): string[] => addressesIn(text.replace(FENCED, " ").replace(INLINE, " "));

const pathOf = (word: string): string | undefined => {
  const given = word.replace(TRAILING, "").replace(AT_LINE, "").replace(TRAILING, "");
  if (!/^file:/i.test(given)) return SCHEME.test(given) ? undefined : expandHome(given);
  try {
    return fileURLToPath(given);
  } catch {
    return undefined;
  }
};

// Unlike an address, a path counts in inline code, since backticks are how a path is usually written.
const pathsIn = (text: string): string[] => {
  const out = new Set<string>();
  for (const word of text.replace(FENCED, " ").split(BREAK)) {
    const given = pathOf(word);
    if (!given || !isAbsolute(given) || !FileKind.of(given) || !isFile(given)) continue;
    const real = realpathSync(given);
    if (Tracked.isTrackable(real)) out.add(real);
  }
  return [...out];
};

const KIND = "links";

const Ledger = z.object({
  isResearch: z.boolean().optional(),
  links: z.array(z.string()),
  offset: z.number(),
  reply: z.string().optional(),
}) satisfies z.ZodType<Ledger>;

const ledgerOf = (key: string): Ledger =>
  Documents.get({ kind: KIND, key, schema: Ledger }) ?? { links: [], offset: 0 };

const placeSite = ({ held, href, isLive, key }: SitePlacing): void => {
  const url = new URL(href);
  if (findRecord({ among: held, url })) return;
  const { record: made } = openRecord({ url });
  ArtifactLists.record(made.slug, key);
  held.push(made.slug);
  if (isLive)
    Events.publish({
      topic: "artifact.created",
      key,
      data: { slug: made.slug, title: url.host, path: recordPath(made.slug), isLink: true },
    });
};

// A new page in the folder is announced by the artifacts plugin, so announcing it here too would toast it twice.
const placeFile = ({ isLive, key, path }: FilePlacing): void => {
  const showing = artifactsOf(key);
  const slug = Tracked.enter(path, key);
  if (isLive && !showing.includes(slug) && !Tracked.isPage(path))
    Events.publish({ topic: "artifact.created", key, data: { slug, title: basename(path), path } });
};

// Only what a turn hands over lists: the links and pages of a message either side sent, and the reply that ends Claude's turn, never its narration.
const adopt = ({ key, isLive = false, offset, turns }: LinkAdoption): void => {
  if (!isKey(key)) return;
  const ledger = ledgerOf(key);
  const links = new Set(ledger.links);
  const held = ArtifactLists.entries(key);
  let { isResearch, reply } = ledger;
  const take = (said: string, place: () => void): void => {
    if (links.has(said)) return;
    links.add(said);
    place();
  };
  const takeSite = (href: string): void => take(href, () => placeSite({ held, href, isLive, key }));
  const takeFile = (local: string): void => take(local, () => placeFile({ isLive, key, path: local }));
  const give = (said: string): void => {
    if (!isResearch) for (const href of linksOf(said)) takeSite(href);
    for (const local of pathsIn(said)) takeFile(local);
  };
  const handOver = (): void => {
    if (reply) give(reply);
    reply = undefined;
    isResearch = undefined;
  };
  const giveAttached = (one: MessageAttachment): void => {
    if (one.kind === "file") for (const local of pathsIn(one.path)) takeFile(local);
    if (one.kind === "link") for (const href of linksOf(one.url)) takeSite(href);
  };
  for (const turn of turns) {
    if (turn.role === "user") {
      if (!turn.queued && !turn.joined) handOver();
      for (const href of linksOf(turn.text)) takeSite(href);
      for (const local of pathsIn(turn.text)) if (Tracked.isPage(local)) takeFile(local);
    } else if (turn.kind === "end") handOver();
    else if (turn.kind === "message") {
      give(turn.text);
      for (const one of turn.attached ?? []) giveAttached(one);
      reply = undefined;
    } else if (turn.kind === "narration" || turn.kind === "answer") reply = turn.text;
    else if (turn.kind === "acting" && WEB_TOOLS.has(turn.tool ?? "")) isResearch = true;
  }
  Documents.put({
    kind: KIND,
    key,
    value: {
      ...filled({ isResearch }),
      links: [...links],
      offset,
      ...filled({ reply }),
    },
  });
};

const settled = (work: () => void, key: string): void => {
  try {
    work();
  } catch (error) {
    console.error(`[links] could not adopt the links of ${key}`, error);
  }
};

const catchUp = ({ key, path }: LinkCatchUp): void => {
  const since = ledgerOf(key).offset;
  const { turns, offset } = conversationOf({ key, path, since });
  if (offset > since) adopt({ key, turns, offset });
};

export const Links = {
  /** Takes what the mod just told, which the transcript already holds up to where it ends now. */
  adopt: ({ key, turns }: Pick<LinkAdoption, "key" | "turns">): void =>
    settled(() => adopt({ key, turns, offset: transcriptOf(key)?.size ?? 0, isLive: true }), key),
  catchUp: (ref: LinkCatchUp): void => settled(() => catchUp(ref), ref.key),
  forget: (key: string): void => {
    Documents.drop(KIND, key);
  },
  isKept: (key: string): boolean => !!Documents.get({ kind: KIND, key, schema: Ledger }),
  of: linksOf,
};
