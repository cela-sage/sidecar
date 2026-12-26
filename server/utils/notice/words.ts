import type { Ask, AskOf, AskType } from "../../../shared/types/asks.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { MacNotice } from "../../../shared/types/notice.ts";
import type { Place } from "../../../shared/types/place.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Projects } from "../../../lib/project/store.ts";
import { AskWords } from "../../../shared/utils/ask-words.ts";
import { Faults } from "../../../shared/utils/conversation/fault.ts";
import type { RaisedAsk } from "../../../shared/utils/raised-ask.ts";
import { ProjectLeads } from "../project/lead.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { OpenQuestions } from "../question/open.ts";

type Said = Omit<MacNotice, "id">;
type SaidOf<K extends AskType> = (ask: AskOf<K>, sessions: LiveSession[]) => Said;

const CHIEF = "Chief of Staff";
const LEAD = "Project Lead";
const LITTLE = "Sprout";
const CLAUDE = "Claude Code";

const lines = (...parts: (string | undefined)[]): string => parts.filter(Boolean).join("\n");
const linesOf = ({ headline, why }: RaisedAsk): string => lines(headline, why);

const asker = (sessions: LiveSession[], from?: string): LiveSession | undefined =>
  sessions.find(({ key, name }) => key === from || name === from);

const nameOf = (sessions: LiveSession[], from = ""): string => {
  const session = asker(sessions, from);
  if (session?.seat?.role === "EA") return CHIEF;
  if (session?.seat?.role === "OA") return [LITTLE, session.name].filter(Boolean).join(" · ");
  return session?.agent?.name ?? Faces.all().get(from)?.name ?? session?.name ?? (from || "An agent");
};

// What no chat of its own can answer is answered in the Project Lead's.
const leadOf = (sessions: LiveSession[], project?: string): Pick<Said, "place"> => {
  const lead = ProjectLeads.lasting(project ?? ProjectLeads.home()?.key, sessions);
  return lead ? { place: { kind: "conversation", key: lead.key } } : {};
};

const chatOf = (key: string): { place: Place } => ({ place: { kind: "conversation", key } });

const decision: SaidOf<"escalation" | "hire"> = ({ detail: { from, project, question } }, sessions) => ({
  title: nameOf(sessions, from),
  body: linesOf(AskWords.raised(question)),
  ...leadOf(sessions, project),
});

const SAID: { [K in AskType]?: SaidOf<K> } = {
  block: ({ detail: { key }, what }, sessions) => ({
    title: nameOf(sessions, key),
    body: lines(AskWords.blocked, what),
    ...chatOf(key),
  }),
  dismiss: ({ detail: { line, project, reason, rows }, from }, sessions) => ({
    title: nameOf(sessions, from),
    body: lines(AskWords.dismiss(rows), line ?? reason),
    ...leadOf(sessions, project ?? asker(sessions, from)?.seat?.project),
  }),
  escalation: decision,
  hire: decision,
  login: (_ask, sessions) => ({ title: CLAUDE, body: AskWords.login, ...leadOf(sessions) }),
  mention: ({ detail: { from, post, slug, text } }, sessions) => ({
    title: nameOf(sessions, from),
    body: linesOf(AskWords.raised(text)),
    place: { kind: "channel", slug, thread: post },
  }),
  permission: ({ detail: { key, ref }, what }, sessions) => {
    const [question] = OpenQuestions.open().find((one) => one.ref === ref)?.questions ?? [];
    return {
      title: nameOf(sessions, key),
      body: lines(AskWords.permission(question?.tool?.name ?? "a tool"), what),
      ...chatOf(key),
    };
  },
  prompt: ({ detail: { key } }, sessions) => ({
    title: nameOf(sessions, key),
    body: linesOf(AskWords.plan),
    ...chatOf(key),
  }),
  question: ({ detail: { key }, what }, sessions) => ({ title: nameOf(sessions, key), body: what, ...chatOf(key) }),
  setup: (_ask, sessions) => ({ title: CLAUDE, body: linesOf(AskWords.setup), ...leadOf(sessions) }),
  stopped: ({ detail: { key }, what }, sessions) => ({
    title: nameOf(sessions, key),
    body: lines(AskWords.stopped(1), Faults.shortOf(what)),
    ...chatOf(key),
  }),
};

const saidOf = <K extends AskType>(ask: AskOf<K> & { kind: K }, sessions: LiveSession[]): Said | undefined =>
  SAID[ask.kind]?.(ask, sessions);

/** An ask as its asker texts it, or nothing for one no card shows. */
const ofAsk = (ask: Ask, sessions: LiveSession[]): MacNotice | undefined => {
  const said = saidOf(ask, sessions);
  return said && { id: ask.id, ...said };
};

const ofStopped = (count: number, sessions: LiveSession[]): MacNotice => ({
  id: "stopped",
  title: CLAUDE,
  body: AskWords.stopped(count),
  ...leadOf(sessions),
});

const ofTicket = ({ slug, task: { project, team }, title }: TaskFile, sessions: LiveSession[]): MacNotice => {
  const held = team && sessions.find(({ seat }) => seat?.role === "AL" && seat.team === team);
  return {
    id: `sign-off:${slug}`,
    title: held ? nameOf(sessions, held.key) : (Projects.find(project)?.lead?.name ?? LEAD),
    body: lines(title, AskWords.signOff),
    place: { kind: "ticket", slug },
  };
};

export interface MacWordsOfChatOptions {
  key: string;
  sessions: LiveSession[];
  text: string;
}

const ofChat = ({ key, sessions, text }: MacWordsOfChatOptions): MacNotice => ({
  id: `chat:${key}`,
  title: nameOf(sessions, key),
  body: text,
  ...chatOf(key),
});

export const MacWords = { ofAsk, ofChat, ofStopped, ofTicket };
