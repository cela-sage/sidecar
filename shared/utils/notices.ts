import type {
  NoticeEarlier,
  NoticeFeed,
  NoticeRow,
} from "../types/notices.ts";
import type { LiveSession } from "../types/session.ts";
import type { Busy } from "./busy.ts";
import { Plain } from "./plain.ts";
import { Titles } from "./titles.ts";

export interface NoticeInput {
  feed: NoticeFeed;
  sessions: LiveSession[];
  busy: Record<string, Busy>;
}

const RAISE = "raise:";

const raiseId = (post: string): string => `${RAISE}${post}`;
const postOf = (id: string): string | undefined => (id.startsWith(RAISE) ? id.slice(RAISE.length) : undefined);
const askId = (slug: string, thread: string): string => `ask:${slug}:${thread}`;
const finishedId = (slug: string, at: string): string => `finished:${slug}:${at}`;
const promptId = (key: string, since: number): string => `prompt:${key}:${since}`;
const updateId = (version: string): string => `claude:${version}`;

const whoOf = (from: string | undefined, sessions: LiveSession[]): string => {
  if (!from) return "An agent";
  const session = sessions.find((one) => one.key === from || one.name === from);
  if (session?.agent) return session.agent.name;
  const title = session?.name ?? from;
  return Titles.parse(title)?.rest || title;
};

const whereOf = ({ name, cwd }: LiveSession): string => {
  const title = name ? Titles.parse(name) : undefined;
  if (!title) return cwd.split("/").filter(Boolean).at(-1) ?? cwd;
  const slug = title.role === "IC" || title.role === "SL" ? title.words[title.words.indexOf(title.role) + 1] : undefined;
  return slug ? `#${slug}` : `[${title.token}]`;
};

const promptOf =
  (sessions: LiveSession[]) =>
  (session: LiveSession): NoticeRow => {
    const since = session.waitingSince ?? session.lastActive ?? 0;
    return {
      id: promptId(session.key, since),
      kind: "prompt",
      who: whoOf(session.key, sessions),
      where: whereOf(session),
      what: session.needs ?? "Waits on your answer",
      at: new Date(since).toISOString(),
      target: { kind: "conversation", key: session.key },
    };
  };

const isWaiting =
  (busy: NoticeInput["busy"]) =>
  ({ key, presence, status }: LiveSession): boolean =>
    presence === "online" && (status === "waiting" || !!busy[key]?.asking);

const raisedText = (text: string): string => Plain.of(text.replace(/^@boss[\s,:]*/i, ""));

const timeOf = (at: string): number => Date.parse(at) || 0;

const newestFirst = <T extends { at: string }>(rows: T[]): T[] =>
  rows.toSorted((a, b) => timeOf(b.at) - timeOf(a.at));

const open = ({ feed, sessions, busy }: NoticeInput): NoticeRow[] => {
  const done = new Set([...feed.done, ...feed.read]);
  const rows: NoticeRow[] = [
    ...feed.raises.map((raise): NoticeRow => ({
      id: raiseId(raise.post),
      kind: "raise",
      slug: raise.slug,
      who: whoOf(raise.from, sessions),
      where: `#${raise.slug}`,
      what: raisedText(raise.text),
      at: raise.at,
      target: { kind: "raise", raise },
    })),
    ...feed.asks.map((ask): NoticeRow => ({
      id: askId(ask.slug, ask.thread),
      kind: ask.kind,
      slug: ask.slug,
      who: whoOf(ask.from, sessions),
      where: `#${ask.slug}`,
      what: ask.kind === "hire" ? `Hire: ${ask.question}` : ask.question,
      at: ask.at,
      target: { kind: "document", slug: ask.slug },
    })),
    ...feed.finished.map((one): NoticeRow => ({
      id: finishedId(one.slug, one.at),
      kind: "finished",
      slug: one.slug,
      who: whoOf(one.from, sessions),
      where: `#${one.slug}`,
      what: `Finished ${one.title}, which waits on your mark`,
      at: one.at,
      target: { kind: "document", slug: one.slug },
    })),
    ...feed.updates.map((one): NoticeRow => ({
      id: updateId(one.to),
      kind: "update",
      who: "Claude Code",
      where: "Update",
      what: `${one.to} is available, and this is ${one.from}`,
      at: new Date(one.at).toISOString(),
      target: { kind: "claude" },
    })),
    ...sessions.filter(isWaiting(busy)).map(promptOf(sessions)),
  ];
  return newestFirst(rows.filter((row) => !done.has(row.id)));
};

const earlier = ({ feed, sessions }: Pick<NoticeInput, "feed" | "sessions">): NoticeEarlier[] =>
  newestFirst(feed.earlier).map((one) => ({ ...one, who: whoOf(one.who, sessions) }));

export const Notices = { askId, earlier, open, postOf, raiseId, raisedText, whereOf, whoOf };
