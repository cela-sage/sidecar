import { uniq } from "es-toolkit";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { SignedRelay } from "../../../shared/utils/conversation/relay.ts";
import { RoutineWords, type RoutineTold } from "../../../shared/utils/routine.ts";
import { StillCard } from "../../../shared/utils/ticket/still.ts";
import { Waiting } from "../../../shared/utils/wait.ts";

export interface AsideNote {
  words: string;
  paths: string[];
  pages: string[];
}

export type Aside =
  | { kind: "talk"; slug: string; who: string[]; thread?: string; isAnswer?: boolean; verdict?: string }
  | { kind: "notes"; by?: string; key?: string; notes: AsideNote[]; routine?: RoutineTold };

// A chat keeps the notes it was sent as they were, and the older ones call the user @boss.
const OPENER =
  /^(`[0-9a-f]{8}`|[^\n`]+?) (in|mentioned you in|answered your @(?:user|boss) in) #([a-z0-9][a-z0-9-]*)[^:\n]*:\s*/;
const ANSWERED = /^answered/;
const SIGNED = /^(?:(.+) )?([0-9a-f]{8})$/;
const VERDICT = /^(?:\p{Extended_Pictographic}\uFE0F?\s)+(yes|no),/u;

const talkOf = (text: string): Aside | undefined => {
  const { words, hints } = ChannelNote.parse(text);
  const [opener, who = "", verb, slug] = OPENER.exec(words) ?? [];
  if (!opener || !slug) return undefined;
  const thread = hints.map((hint) => ChannelNote.placeOf(hint)?.thread).find(Boolean);
  const [, verdict] = VERDICT.exec(words.slice(opener.length)) ?? [];
  return {
    kind: "talk",
    slug,
    who: [who.startsWith("`") ? who.replaceAll("`", "") : ChannelCast.you.key],
    ...filled({ thread }),
    ...(verb && ANSWERED.test(verb) ? { isAnswer: true } : {}),
    ...filled({ verdict }),
  };
};

const of = (text: string): Aside => {
  const signed = SignedRelay.parse(text);
  const said = signed?.words ?? text;
  const talk = talkOf(said);
  if (talk) return talk;
  const { text: words, paths, pages } = AttachedFiles.mediaOf(ChannelNote.parse(said).words);
  const [, name, key] = SIGNED.exec(signed?.by ?? "") ?? [];
  const by = name ?? (key ? undefined : signed?.by);
  const routine = by === SignedRelay.SIDECAR ? RoutineWords.toldOf(words) : undefined;
  return { kind: "notes", ...filled({ by, key, routine }), notes: [{ words, paths, pages }] };
};

/** The job that started by itself, which stands over what came of it and so never folds into other notes. */
const routineOf = (aside: Aside): RoutineTold | undefined => (aside.kind === "notes" ? aside.routine : undefined);

const joined = (one: Aside, next: Aside): Aside | undefined => {
  if (routineOf(one) || routineOf(next)) return undefined;
  if (one.kind === "talk" && next.kind === "talk" && one.slug === next.slug) {
    const { slug } = one;
    const thread = next.thread ?? one.thread;
    return { kind: "talk", slug, who: uniq([...one.who, ...next.who]), ...filled({ thread }) };
  }
  if (one.kind === "notes" && next.kind === "notes" && one.key === next.key && one.by === next.by)
    return { ...one, notes: [...one.notes, ...next.notes] };
  return undefined;
};

const isBySidecar = (aside: Aside): boolean => aside.kind === "notes" && aside.by === SignedRelay.SIDECAR;

/** What the chat shows already: the row an agent waited on, and the ticket's card on top. */
const isShown = (aside: Aside): boolean =>
  aside.kind === "notes" && aside.notes.every(({ words }) => Waiting.isTold(words) || StillCard.isTold(words));

export const Asides = { isBySidecar, isShown, joined, of, routineOf };
