import { statSync } from "node:fs";
import { sortBy } from "es-toolkit";
import { Json } from "../../../lib/json.ts";
import type { PressRecord, PressRecords, PressSpot, PressVersion } from "../../../shared/types/press.ts";
import { PressCards, type PressCard } from "../../../shared/utils/press/index.ts";
import { MessageTool } from "../../../shared/utils/conversation/message/tool.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ChannelStore } from "../channel/store.ts";
import { readBack, transcriptOf } from "../conversation/list/transcripts.ts";
import { entryTurns } from "../conversation/row/entry.ts";
import { Scripted } from "../conversation/row/scripted.ts";
import { HelperStore } from "../helper/store.ts";
import type { Caller } from "../workstream/caller.ts";
import { PressAuthors } from "./author.ts";
import { Replies } from "./source.ts";
import { PressStore } from "./store.ts";

interface Written extends Omit<PressSpot, "conversation"> {
  id: string;
  key: string;
  at: string;
  isSent: boolean;
  link: string[];
  asks?: string;
  ref?: string;
}

interface Saying extends Pick<Written, "at" | "isSent" | "ref" | "turn"> {
  text: string;
}

export interface PressAsked {
  id: string;
  at: string;
  link: string[];
  spot: PressSpot;
  asks?: string;
}

interface Read {
  path: string;
  end: number;
  cards: Written[];
}

const OPENERS = ["::ask{", "::button{", "::question{", "::route-ask{", "::ticket-action{"].map((one) =>
  Buffer.from(one),
);
const CARD = /::(?:ask|button|question|route-ask|ticket-action)\{[^}]*(?:\bid=|#)/;
const TEXTED_ASK = Buffer.from('"ask":{');

const kept = new Map<string, Read>();

const hasId = (text: string): boolean => CARD.test(text);

interface CardMark {
  mark: Buffer;
  holdsCard: (line: Buffer) => boolean;
}

const MARKS: CardMark[] = [
  {
    mark: Buffer.from("::"),
    holdsCard: (line) => OPENERS.some((one) => line.includes(one)) && hasId(line.toString("utf8")),
  },
  { mark: Buffer.from(`"name":"${MessageTool.ID}"`), holdsCard: (line) => line.includes(TEXTED_ASK) },
  { mark: Buffer.from('"is_error":true'), holdsCard: () => true },
];

const linesFrom = ({ path, end }: Pick<Read, "path" | "end">, to: number): Pick<Read, "end"> & { lines: string[] } => {
  const found = new Map<number, string>();
  let read = end;
  for (const { mark, holdsCard } of MARKS) {
    const visit = (line: Buffer, at: number): boolean => {
      if (holdsCard(line)) found.set(at, line.toString("utf8"));
      return false;
    };
    read = readBack({ path, from: end, to, mark, visit })?.end ?? read;
  }
  const lines = sortBy([...found], [([at]) => at]).map(([, line]) => line);
  return { lines, end: read };
};

const asksOf = (card?: PressCard): string | undefined => {
  if (card?.kind === "question") return PressCards.aboutOf(card);
  return card?.kind === "ask" ? card.title : undefined;
};

const cardsIn = async ({ at, isSent, ref, text, turn }: Saying, author: Caller): Promise<Written[]> => {
  const nodes = await Replies.checkedOf(text, author);
  return PressCards.cardsOf(nodes).flatMap((node, card) => {
    const id = PressCards.idOf(node);
    if (!id) return [];
    const asked = PressCards.cardOf(node);
    const link = asked?.kind === "question" ? asked.link : [];
    const key = PressStore.keyOf({ turn, card });
    return [{ id, key, at, isSent, link, turn, card, ...filled({ asks: asksOf(asked), ref }) }];
  });
};

const writtenIn = async (entry: Record<string, unknown> | undefined, author: Caller): Promise<Written[]> => {
  const turn = Json.text(entry?.uuid);
  const at = Json.text(entry?.timestamp);
  const said = entry && Replies.sayingOf(entry);
  if (!turn || !at || !said?.text) return [];
  return cardsIn({ at, isSent: said.kind === "message", text: said.text, turn, ...filled({ ref: said.ref }) }, author);
};

const refusedIn = (entry: Record<string, unknown> | undefined): string | undefined =>
  entry && entryTurns(entry).find(({ failed }) => failed)?.ref;

// A Sprout's words are read in its thread, where each stands as a post, and its card is pressed there.
const postedBy = async (conversation: string, author: Caller): Promise<Written[]> => {
  const helper = HelperStore.byKey(conversation);
  if (!helper) return [];
  const posts = ChannelStore.read(helper.room).flatMap((one) =>
    one.kind === "post" && one.by === conversation && hasId(one.text) ? [one] : [],
  );
  const cards = posts.map(({ at, id, text }) => cardsIn({ at, isSent: true, text, turn: id }, author));
  return (await Promise.all(cards)).flat();
};

const saidBy = async (conversation: string, author: Caller): Promise<Written[]> => {
  const ref = transcriptOf(conversation);
  if (!ref) return [];
  const size = statSync(ref.path).size;
  const was = kept.get(conversation);
  const held = was?.path === ref.path && was.end <= size ? was : { path: ref.path, end: 0, cards: [] };
  if (held.end === size) return held.cards;
  const { lines, end } = linesFrom(held, size);
  let cards = held.cards;
  for (const line of lines) {
    const entry = Json.recordOf(line);
    const refused = refusedIn(entry);
    cards = [...cards.filter(({ ref }) => !refused || ref !== refused), ...(await writtenIn(entry, author))];
  }
  kept.set(conversation, { path: ref.path, end, cards });
  return cards;
};

// A card written again outside the message that sent it is one line of the work log, so the sent one stays the newest.
const withoutCopies = (cards: Written[]): Written[] => {
  const sent = new Set<string>();
  return cards.filter(({ id, isSent }) => {
    if (isSent) sent.add(id);
    return isSent || !sent.has(id);
  });
};

const cardsOf = async (conversation: string): Promise<Written[]> => {
  const author = PressAuthors.of(conversation);
  const said = await saidBy(conversation, author);
  const scripted = await Promise.all(Scripted.entries(conversation).map((entry) => writtenIn(entry, author)));
  const beside = [...scripted.flat(), ...(await postedBy(conversation, author))];
  return withoutCopies(beside.length ? sortBy([...said, ...beside], [({ at }) => at]) : said);
};

const sentAt = ({ card, rows }: PressRecord): string | undefined =>
  [card, ...Object.values(rows)]
    .flatMap((one) => (one?.state === "done" ? [one.at] : []))
    .sort()
    .at(-1);

const versionsOf = (cards: Written[], records: PressRecords): Record<string, PressVersion> => {
  const versions: Record<string, PressVersion> = {};
  for (const group of Map.groupBy(cards, (one) => one.id).values()) {
    let earlier: string | undefined;
    for (const [at, one] of group.entries()) {
      const replaced = group[at + 1]?.at;
      if (replaced || earlier) versions[one.key] = filled({ replaced, earlier });
      const record = records[one.key];
      const sent = record && sentAt(record);
      if (sent && (!earlier || sent > earlier)) earlier = sent;
    }
  }
  return versions;
};

const of = async (conversation: string): Promise<Record<string, PressVersion>> =>
  versionsOf(await cardsOf(conversation), PressStore.all(conversation));

/** The cards a conversation's own ids name, each as it was last written. */
const newest = async (conversation: string): Promise<PressAsked[]> => {
  const byId = new Map((await cardsOf(conversation)).map((one) => [one.id, one]));
  return [...byId.values()].map(({ asks, at, card, id, link, turn }) => ({
    id,
    at,
    link,
    spot: { conversation, turn, card },
    ...filled({ asks }),
  }));
};

const newestOf = async (conversation: string, id: string): Promise<PressSpot | undefined> =>
  (await newest(conversation)).find((one) => one.id === id)?.spot;

export const PressVersions = { hasId, newest, newestOf, of };
