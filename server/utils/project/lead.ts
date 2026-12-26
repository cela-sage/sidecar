import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Started } from "../../../shared/types/conversation/spawn.ts";
import type { LiveSession, Seat } from "../../../shared/types/conversation/status.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import type { VoicePick } from "../../../shared/utils/project/index.ts";
import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Projects } from "./index.ts";
import { TaskNotes } from "../workstream/notes.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Roles } from "../conversation/process/role.ts";
import { Scripted } from "../conversation/row/scripted.ts";
import { PressStore } from "../press/store.ts";

export interface StartInput {
  /** The conversation whose words these are, which are the user's own where it is left out. */
  from?: string;
  text: string;
  slug?: string;
  project?: string;
}

// Whoever texted the user through onboarding is the one who answers after it.
const CHIEF_VOICE: VoicePick = { line: "", name: "real" };

const Settings = z.object({
  agent: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
});

const settings = (): z.infer<typeof Settings> => {
  const parsed = Settings.safeParse(SidecarConfig.read().assistant ?? {});
  return parsed.success ? parsed.data : Settings.parse({});
};

const home = (): Project | undefined => Projects.find(settings().project) ?? Projects.list()[0];

// Each project has its own lead, and Chief of Staff is of no project.
const seatIn = (project?: string): Seat => (project ? { role: "PL", project } : { role: "EA" });

const lasting = (project?: string, sessions = liveSessions()): LiveSession | undefined => {
  const { role } = seatIn(project);
  return Seated.latestFirst(sessions.filter(({ seat }) => seat?.role === role && seat?.project === project))[0];
};

const wakeAndTell = async (session: LiveSession, { text, slug }: StartInput): Promise<Started> => {
  const sent = await deliver({ key: session.key, text, ...filled({ slug }), fromPlugin: OwnPage.ORIGIN });
  if (!sent.delivered)
    return {
      started: false,
      reason: `${session.name ?? session.key} did not take it, because ${DELIVERY_WHY[sent.reason]}.`,
    };
  TaskNotes.heard({
    caller: { who: "YOU", from: session.name ?? session.key },
    kind: "message",
    text,
    ...filled({ slug }),
  });
  return { started: true, key: session.key };
};

// What Sidecar said in its name before it had a conversation goes on in that conversation, with what the user pressed there.
const beginAs = (key: string, project?: string): void => {
  const moved = { from: Unsaid.keyOf(project), to: key };
  Scripted.carry(moved);
  PressStore.carry(moved);
};

/** The key of the chat with a project's lead, or with Chief of Staff, also before its first conversation. */
const chatOf = (project?: string, sessions = liveSessions()): string =>
  lasting(project, sessions)?.key ?? Unsaid.keyOf(project);

interface Launching extends StartInput {
  where?: Project;
  /** Sidecar has it say something first, so the words it starts with are not the user's. */
  isRaised?: boolean;
}

const launch = async ({ from, isRaised = false, text, slug, where }: Launching): Promise<Started> => {
  const { agent } = settings();
  const prompt = slug ? `While reading the task ${slug}:\n\n${text}` : text;
  const ran = await Roles.launch({
    seat: seatIn(where?.key),
    ...filled({ agent }),
    ...filled({ voice: where ? where.lead?.voice : CHIEF_VOICE }),
    prompt,
    by: from ?? "YOU",
    isHis: !from && !isRaised,
    ...filled({ from }),
  });
  if ("failed" in ran) return { started: false, reason: ran.failed };
  if (ran.key) beginAs(ran.key, where?.key);
  if (slug)
    TaskNotes.heard({
      caller: { who: "YOU", from: where?.lead?.name ?? "Chief of Staff" },
      kind: "message",
      text,
      slug,
    });
  return { started: true, ...filled({ key: ran.key }) };
};

/** Starts Chief of Staff with what Sidecar has them tell the user. */
const raise = (text: string): Promise<Started> => launch({ text, isRaised: true });

/** Hands words to a project's lead, or to Chief of Staff where none is named, and starts whoever it is with them the first time. */
const start = async ({ project, ...input }: StartInput): Promise<Started> => {
  const where = Projects.find(project);
  if (project && !where) return { started: false, reason: `There is no project ${project}.` };
  const session = lasting(where?.key);
  return session ? wakeAndTell(session, input) : launch({ ...input, ...filled({ where }) });
};

export const ProjectLeads = { chatOf, home, lasting, raise, seatIn, start };
