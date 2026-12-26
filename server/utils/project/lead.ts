import { homedir } from "node:os";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Started } from "../../../shared/types/conversation/spawn.ts";
import type { LiveSession, Seat } from "../../../shared/types/conversation/status.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import type { VoicePick } from "../../../shared/utils/project/index.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Projects } from "./index.ts";
import { TaskNotes } from "../workstream/notes.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Roles } from "../conversation/process/role.ts";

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

interface Launching extends StartInput {
  where?: Project;
}

const launch = async ({ from, text, slug, where }: Launching): Promise<Started> => {
  const { agent } = settings();
  const prompt = slug ? `While reading the task ${slug}:\n\n${text}` : text;
  const ran = await Roles.launch({
    seat: seatIn(where?.key),
    ...filled({ agent }),
    ...(where ? {} : { cwd: homedir(), voice: CHIEF_VOICE }),
    prompt,
    by: from ?? "YOU",
    isHis: !from,
    ...filled({ from }),
  });
  if ("failed" in ran) return { started: false, reason: ran.failed };
  if (slug)
    TaskNotes.heard({
      caller: { who: "YOU", from: where?.lead?.name ?? "Chief of Staff" },
      kind: "message",
      text,
      slug,
    });
  return { started: true, ...filled({ key: ran.key }) };
};

/** Hands words to a project's lead, or to Chief of Staff where none is named, and starts whoever it is with them the first time. */
const start = async ({ project, ...input }: StartInput): Promise<Started> => {
  const where = Projects.find(project);
  if (project && !where) return { started: false, reason: `There is no project ${project}.` };
  const session = lasting(where?.key);
  return session ? wakeAndTell(session, input) : launch({ ...input, ...filled({ where }) });
};

export const ProjectLeads = { home, lasting, start };
