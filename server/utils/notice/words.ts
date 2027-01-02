import type { Ask, AskOf, AskType } from "../../../shared/types/asks.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { MacNotice } from "../../../shared/types/notice.ts";
import type { Place } from "../../../shared/types/place.ts";
import type { Question } from "../../../shared/types/question.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { AskWords } from "../../../shared/utils/ask-words.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { MentionAnswers } from "../../../shared/utils/mention-answer.ts";
import type { RaisedAsk } from "../../../shared/utils/raised-ask.ts";
import { OpenQuestions } from "../question/open.ts";
import type { AskedInChat } from "./card.ts";
import type { KeptNotice, NoticeChoice } from "./kept.ts";
import { Speakers, type Speaker } from "./speaker.ts";

export interface Told extends Pick<MacNotice, "body" | "id" | "title">, Omit<KeptNotice, "isOver"> {
  speaker: Speaker;
  where?: string;
}

type Said = Pick<Told, "body" | "choices" | "place" | "speaker" | "takesWords" | "title" | "where">;
type SaidOf<K extends AskType> = (ask: AskOf<K>, sessions: LiveSession[]) => Said;

const MOST_ANSWERS = 5;

const wordsOf = ({ headline, why, written }: RaisedAsk): Pick<Said, "body" | "title"> => ({
  title: headline,
  body: written ? Plain.of(written) : (why ?? ""),
});

/** What an agent texted without a card, where the paragraph with the question leads, or else the first. */
const textedOf = (text: string): Pick<Said, "body" | "title"> => {
  const paragraphs = text.split("\n");
  const asks = paragraphs.findIndex((one) => AskWords.raised(one).headline.endsWith("?"));
  const at = Math.max(asks, 0);
  const { body, title } = wordsOf(AskWords.raised(paragraphs[at] ?? ""));
  return { title, body: paragraphs.with(at, body).filter(Boolean).join("\n") };
};

const chatOf = (
  { key }: Speaker,
  landing: Omit<Extract<Place, { kind: "conversation" }>, "key" | "kind"> = {},
): Place => ({
  kind: "conversation",
  key,
  ...landing,
});

const INSIDE = { choices: [], takesWords: false } satisfies Pick<Said, "choices" | "takesWords">;

const picksOf = (options: { label: string }[]): NoticeChoice[] =>
  options.slice(0, MOST_ANSWERS).map(({ label }) => ({ label, reply: { pick: label } }));

const decision: SaidOf<"escalation" | "hire"> = ({ detail: { options, project, question }, id }, sessions) => {
  const speaker = Speakers.leading(sessions, project);
  return {
    ...wordsOf(AskWords.raised(question)),
    speaker,
    choices: picksOf(options),
    takesWords: true,
    place: chatOf(speaker, { ask: id }),
  };
};

const dismissal: SaidOf<"dismiss"> = ({ detail: { line, project, reason, rows }, from, id }, sessions) => {
  const by = Speakers.of(sessions, from);
  const home = project ?? sessions.find(({ key }) => key === by.key)?.seat.project;
  const speaker = by.role === "EA" ? by : Speakers.leading(sessions, home);
  return {
    ...INSIDE,
    speaker,
    title: AskWords.dismiss(rows),
    body: line ?? reason,
    place: chatOf(speaker, { ask: id }),
  };
};

const mention: SaidOf<"mention"> = ({ detail: { from, options, post, slug, text } }, sessions) => {
  const speaker = Speakers.of(sessions, from);
  const answers = MentionAnswers.of({ name: speaker.name, text, ...(options ? { options } : {}) });
  return {
    ...wordsOf(AskWords.raised(text)),
    speaker,
    where: `#${slug}`,
    choices: answers.slice(0, MOST_ANSWERS).map(({ label, reply }) => ({ label, reply })),
    takesWords: true,
    place: { kind: "channel", slug, thread: post, post },
  };
};

const askedOf = (ref: string): Question[] => OpenQuestions.open().find((one) => one.ref === ref)?.questions ?? [];

const permission: SaidOf<"permission"> = ({ detail: { key, ref }, what }, sessions) => {
  const speaker = Speakers.of(sessions, key);
  const [question] = askedOf(ref);
  return {
    ...INSIDE,
    speaker,
    title: AskWords.permission(question?.tool?.name ?? "a tool"),
    body: what,
    place: chatOf(speaker),
  };
};

const question: SaidOf<"question"> = ({ detail: { key, ref }, what }, sessions) => {
  const speaker = Speakers.of(sessions, key);
  const [first, ...more] = askedOf(ref);
  const isOne = !!first && !more.length && !first.multi;
  const choices = isOne ? first.options.slice(0, MOST_ANSWERS) : [];
  return {
    speaker,
    title: what,
    body: more.length ? `And ${more.length} more in our chat` : "",
    choices: choices.map(({ label }) => ({ label, reply: { answers: { [what]: label } } })),
    takesWords: isOne && !first.closed,
    place: chatOf(speaker),
  };
};

const prompt: SaidOf<"prompt"> = ({ detail: { key } }, sessions) => {
  const speaker = Speakers.of(sessions, key);
  return { ...INSIDE, ...wordsOf(AskWords.plan), speaker, place: chatOf(speaker) };
};

const SAID: { [K in AskType]?: SaidOf<K> } = {
  dismiss: dismissal,
  escalation: decision,
  hire: decision,
  mention,
  permission,
  prompt,
  question,
};

const saidOf = <K extends AskType>(ask: AskOf<K> & { kind: K }, sessions: LiveSession[]): Said | undefined =>
  SAID[ask.kind]?.(ask, sessions);

const ofAsk = (ask: Ask, sessions: LiveSession[]): Told | undefined => {
  const said = saidOf(ask, sessions);
  if (!said) return undefined;
  const asker = [ask.from ?? said.speaker.key, ask.slug].filter(Boolean).join(":");
  return { id: ask.id, aim: { kind: "ask", id: ask.id }, asker, ...said };
};

const ofTicket = ({ slug, task: { project }, title }: TaskFile, sessions: LiveSession[]): Told => ({
  ...INSIDE,
  id: `sign-off:${slug}`,
  aim: { kind: "ticket", slug },
  asker: `ticket:${slug}`,
  speaker: Speakers.leading(sessions, project),
  title,
  body: AskWords.signOff,
  place: { kind: "ticket", slug },
});

export interface ChatWords {
  key: string;
  sessions: LiveSession[];
  text: string;
  turn?: string;
}

const speakerIn = ({ key, sessions }: Pick<ChatWords, "key" | "sessions">): Speaker =>
  sessions.some((one) => one.key === key) ? Speakers.of(sessions, key) : Speakers.CHIEF;

/** What an agent finished with. Its first sentence is the news, and the field writes back to it. */
const ofChat = ({ key, sessions, text, turn }: ChatWords): Told => {
  const speaker = speakerIn({ key, sessions });
  const isReached = speaker.key === key;
  return {
    ...textedOf(text),
    id: `chat:${key}`,
    aim: { kind: "chat", key },
    asker: key,
    speaker,
    choices: [],
    takesWords: isReached,
    ...(isReached ? { place: chatOf(speaker, turn ? { at: { turn } } : {}) } : {}),
  };
};

export interface QuestionWords extends Pick<ChatWords, "key" | "sessions"> {
  asked: AskedInChat;
}

const ofQuestion = ({ asked, key, sessions }: QuestionWords): Told => {
  const { card, isGuarded, options, question: title = "", turn, words } = asked;
  const speaker = speakerIn({ key, sessions });
  const isOpen = speaker.key === key && !isGuarded;
  return {
    ...(title && words ? { title, body: words } : wordsOf(AskWords.raised(title || words))),
    id: `card:${turn}:${card}`,
    aim: { kind: "card", conversation: key, turn, card },
    asker: key,
    speaker,
    choices: isOpen ? picksOf(options) : [],
    takesWords: isOpen,
    ...(speaker.key === key ? { place: chatOf(speaker, { at: { turn, card } }) } : {}),
  };
};

export const MacWords = { ofAsk, ofChat, ofQuestion, ofTicket };
