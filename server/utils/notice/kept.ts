import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Place } from "../../../shared/types/place.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Asks } from "../asks/store.ts";
import { Seen } from "../conversation/list/seen.ts";
import { PressClose } from "../press/close.ts";
import { TaskFiles } from "../workstream/file.ts";

const KIND = "notice";
const KEPT_MS = 7 * 86_400_000;

const Aim = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ask"), id: z.string() }),
  z.object({ kind: z.literal("card"), conversation: z.string(), turn: z.string(), card: z.number() }),
  z.object({ kind: z.literal("chat"), key: z.string() }),
  z.object({ kind: z.literal("ticket"), slug: z.string() }),
]);
/** What a notification is about, which says when it is over and where an answer goes. */
export type NoticeAim = z.infer<typeof Aim>;

const Choice = z.object({
  label: z.string(),
  reply: z.object({
    pick: z.string().optional(),
    text: z.string().optional(),
    answers: z.record(z.string(), z.string()).optional(),
  }),
});
export type NoticeChoice = z.infer<typeof Choice>;

export const KeptNotice = z.object({
  aim: Aim,
  asker: z.string(),
  choices: z.array(Choice),
  isOver: z.boolean(),
  place: Place.optional(),
  takesWords: z.boolean(),
});
export type KeptNotice = z.infer<typeof KeptNotice>;

type AimOf<K extends NoticeAim["kind"]> = Extract<NoticeAim, { kind: K }>;

const STANDS: { [K in NoticeAim["kind"]]: (aim: AimOf<K>) => boolean | Promise<boolean> } = {
  ask: ({ id }) => Asks.get(id)?.state === "open",
  card: async ({ card, conversation, turn }) =>
    (await PressClose.open(conversation)).some(({ spot }) => spot.turn === turn && spot.card === card),
  chat: ({ key }) => !!Seen.snapshot()[key],
  ticket: ({ slug }) => TaskFiles.all().some((one) => one.slug === slug && Workstreams.awaitsYou(one.task)),
};

const standsAs = <K extends NoticeAim["kind"]>(kind: K, aim: AimOf<K>): boolean | Promise<boolean> => STANDS[kind](aim);

const get = (id: string): KeptNotice | undefined => Documents.get({ kind: KIND, key: id, schema: KeptNotice });

const put = (id: string, value: KeptNotice): void => Documents.put({ kind: KIND, key: id, value });

const standing = (): { id: string; notice: KeptNotice }[] =>
  Documents.all(KIND, KeptNotice).flatMap(({ key, value }) => (value.isOver ? [] : [{ id: key, notice: value }]));

const end = (ids: string[]): void => {
  for (const id of ids) {
    const notice = get(id);
    if (notice) put(id, { ...notice, isOver: true });
  }
};

const stands = async ({ aim, isOver }: KeptNotice): Promise<boolean> => !isOver && (await standsAs(aim.kind, aim));

/** An agent that asks again in the same place replaces what it asked there before, and its finished work replaces no question. */
const replacedBy = (id: string, { aim, asker }: KeptNotice): string[] =>
  standing().flatMap((one) => {
    const isOlder = one.id !== id && one.notice.asker === asker && one.notice.aim.kind !== "chat";
    return isOlder && aim.kind !== "chat" ? [one.id] : [];
  });

const over = async (): Promise<string[]> => {
  const looked = await Promise.all(standing().map(async ({ id, notice }) => ((await stands(notice)) ? [] : [id])));
  return looked.flat();
};

/** What is over stays a while, since a press on one still has to find its question. */
const prune = (): void => {
  for (const { at, key, value } of Documents.all(KIND, KeptNotice))
    if (value.isOver && at < Date.now() - KEPT_MS) Documents.drop(KIND, key);
};

const placeOf = (id: string): Place | undefined => get(id)?.place;

export const KeptNotices = { end, get, over, placeOf, prune, put, replacedBy, stands };
