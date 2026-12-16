import { statSync } from "node:fs";
import { Json } from "../../../lib/json.ts";
import type { PressRecord, PressRecords, PressVersion } from "../../../shared/types/press.ts";
import { PressCards } from "../../../shared/utils/press/index.ts";
import { readBack, transcriptIndex } from "../conversation/list/transcripts.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";
import { Replies } from "./source.ts";
import { PressStore } from "./store.ts";

interface Written {
  id: string;
  key: string;
  at: string;
}

interface Read {
  path: string;
  end: number;
  cards: Written[];
}

const MARK = Buffer.from("::");
const OPENERS = ["::ask{", "::question{", "::route-ask{", "::ticket-action{"].map((one) => Buffer.from(one));
const CARD = /::(?:ask|question|route-ask|ticket-action)\{[^}]*(?:\bid=|#)/;

const kept = new Map<string, Read>();

const hasId = (text: string): boolean => CARD.test(text);

const linesFrom = (read: Pick<Read, "path" | "end">, size: number): Pick<Read, "end"> & { lines: string[] } => {
  const lines: string[] = [];
  const back = readBack({
    path: read.path,
    from: read.end,
    to: size,
    mark: MARK,
    visit: (line) => {
      if (!OPENERS.some((one) => line.includes(one))) return false;
      const text = line.toString("utf8");
      if (hasId(text)) lines.push(text);
      return false;
    },
  });
  return { lines: lines.reverse(), end: back?.end ?? read.end };
};

// Numbered over every card of the checked reply, as a press counts them, so a key here is the key the press and the page use.
const writtenIn = async (line: string, author: Caller): Promise<Written[]> => {
  const entry = Json.recordOf(line);
  const turn = Json.text(entry?.uuid);
  const at = Json.text(entry?.timestamp);
  const text = entry && Replies.sayingOf(entry);
  if (!turn || !at || !text) return [];
  const nodes = await Replies.checkedOf(text, author);
  return PressCards.cardsOf(nodes).flatMap((node, card) => {
    const id = PressCards.idOf(node);
    return id ? [{ id, key: PressStore.keyOf({ turn, card }), at }] : [];
  });
};

const cardsOf = async (conversation: string): Promise<Written[]> => {
  const ref = transcriptIndex().get(conversation);
  if (!ref) return [];
  const size = statSync(ref.path).size;
  const was = kept.get(conversation);
  const held = was?.path === ref.path && was.end <= size ? was : { path: ref.path, end: 0, cards: [] };
  if (held.end === size) return held.cards;
  const { lines, end } = linesFrom(held, size);
  const author = TaskCaller.of(conversation);
  const cards = [...held.cards];
  for (const line of lines) cards.push(...(await writtenIn(line, author)));
  kept.set(conversation, { path: ref.path, end, cards });
  return cards;
};

const sentAt = ({ card, rows }: PressRecord): string | undefined =>
  [card, ...Object.values(rows)]
    .flatMap((one) => (one?.state === "done" ? [one.at] : []))
    .sort()
    .at(-1);

// Cards that share an id are one ask, so each older one is replaced by the next, and a press on one marks the later ones.
const versionsOf = (cards: Written[], records: PressRecords): Record<string, PressVersion> => {
  const versions: Record<string, PressVersion> = {};
  for (const group of Map.groupBy(cards, (one) => one.id).values()) {
    let earlier: string | undefined;
    for (const [at, one] of group.entries()) {
      const replaced = group[at + 1]?.at;
      if (replaced || earlier)
        versions[one.key] = { ...(replaced ? { replaced } : {}), ...(earlier ? { earlier } : {}) };
      const record = records[one.key];
      const sent = record && sentAt(record);
      if (sent && (!earlier || sent > earlier)) earlier = sent;
    }
  }
  return versions;
};

const of = async (conversation: string): Promise<Record<string, PressVersion>> =>
  versionsOf(await cardsOf(conversation), PressStore.all(conversation));

export const PressVersions = { hasId, of };
