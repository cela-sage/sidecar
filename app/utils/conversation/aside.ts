import { uniq } from "es-toolkit";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { SignedRelay } from "../../../shared/utils/conversation/relay.ts";

/** What another one wrote to the agent of a chat, with the pictures and pages it came with. */
export interface AsideNote {
  words: string;
  paths: string[];
  pages: string[];
}

/** What an agent hears from others inside its own chat: a talk in a channel, or notes sent straight to it. */
export type Aside =
  | { kind: "talk"; slug: string; who: string[]; thread?: string; isAnswer?: boolean; verdict?: string }
  | { kind: "notes"; by?: string; key?: string; notes: AsideNote[] };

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
  return { kind: "notes", ...filled({ by, key }), notes: [{ words, paths, pages }] };
};

/** One aside for two in a row, where both are of the same channel or from the same hand. */
const joined = (one: Aside, next: Aside): Aside | undefined => {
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

export const Asides = { isBySidecar, joined, of };
