import { homedir } from "node:os";
import z from "zod";
import { SidecarConfig } from "../../lib/config.ts";
import type { Started } from "../../shared/types/conversation/spawn.ts";
import type { LiveSession } from "../../shared/types/conversation/status.ts";
import type { Project } from "../../shared/types/workstream/state.ts";
import type { VoicePick } from "../../shared/utils/project/index.ts";
import { Seated } from "../../shared/utils/seated.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Projects } from "./project/index.ts";
import { TaskNotes } from "./workstream/notes.ts";
import { deliver } from "./conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "./conversation/reach/why.ts";
import { OwnPage } from "./artifact/own-page.ts";
import { liveSessions } from "./conversation/list/index.ts";
import { Roles } from "./conversation/process/role.ts";

export interface StartInput {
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

// Each project has its own Chief of Staff, and one with no project exists only while Sidecar has none.
const lasting = (project?: string, sessions = liveSessions()): LiveSession | undefined =>
  Seated.latestFirst(sessions.filter(({ seat }) => seat?.role === "EA" && seat.project === project))[0];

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

const launch = async ({ text, slug, where }: Launching): Promise<Started> => {
  const { agent = Roles.agentOf("EA") } = settings();
  const prompt = slug ? `While reading the task ${slug}:\n\n${text}` : text;
  const ran = await Roles.launch({
    seat: { role: "EA", ...(where ? { project: where.key } : {}) },
    agent,
    ...(where ? {} : { cwd: homedir() }),
    prompt,
    by: "YOU",
    isHis: true,
    voice: CHIEF_VOICE,
  });
  if ("failed" in ran) return { started: false, reason: ran.failed };
  if (slug) TaskNotes.heard({ caller: { who: "YOU", from: "Chief of Staff" }, kind: "message", text, slug });
  return { started: true, ...filled({ key: ran.key }) };
};

const start = async ({ project, ...input }: StartInput): Promise<Started> => {
  const where = project ? Projects.find(project) : home();
  if (project && !where) return { started: false, reason: `There is no project ${project}.` };
  const session = lasting(where?.key);
  return session ? wakeAndTell(session, input) : launch({ ...input, ...filled({ where }) });
};

export const ChiefOfStaff = { home, lasting, start };
