import { homedir } from "node:os";
import z from "zod";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import type { Started } from "../../../shared/types/assistant.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { Project } from "../../../shared/types/task.ts";
import { AssistantTitle } from "../../../shared/utils/assistant-title.ts";
import { Projects } from "../projects.ts";
import { TaskLane } from "../tasks/lane.ts";
import { deliver, type DeliverOptions } from "./inbox.ts";
import { liveSessions } from "./index.ts";
import { Roles } from "./roles.ts";

export interface StartInput {
  text: string;
  slug?: string;
  sending?: Pick<DeliverOptions, "fromPlugin" | "isMarked">;
}

const Settings = z.object({
  agent: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
});

const settings = (): z.infer<typeof Settings> => {
  const parsed = Settings.safeParse(SidecarConfig.read().assistant ?? {});
  return parsed.success ? parsed.data : Settings.parse({});
};

const home = (): Project | undefined => Projects.find(settings().project) ?? Projects.list()[0];

const lasting = (): LiveSession | undefined =>
  liveSessions()
    .filter(({ name }) => AssistantTitle.is(name))
    .sort(
      (a, b) =>
        Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0),
    )[0];

const wakeAndTell = async (session: LiveSession, { text, slug, sending }: StartInput): Promise<Started> => {
  const sent = await deliver({ key: session.key, text, ...(slug ? { slug } : {}), ...sending });
  if (!sent.delivered)
    return { started: false, reason: `${session.name ?? session.key} did not take it: ${sent.reason}.` };
  TaskLane.heard({
    caller: { who: "YOU", from: session.name ?? session.key },
    kind: "message",
    text,
    ...(slug ? { slug } : {}),
  });
  return { started: true, key: session.key };
};

// Named from the start, because a conversation with no title gets a forced extra turn after its answer to name itself.
const launch = async ({ text, slug }: StartInput): Promise<Started> => {
  const { agent = Roles.agentOf("EA") } = settings();
  const where = home();
  const name = AssistantTitle.of(where?.token ?? "sidecar");
  const prompt = slug ? `While reading the task ${slug}:\n\n${text}` : text;
  const ran = await Roles.launch({
    seat: { role: "EA", ...(where ? { project: where.key } : {}) },
    agent,
    cwd: where?.folder ?? homedir(),
    prompt,
    by: "YOU",
    isHis: true,
    name,
  });
  if ("failed" in ran) return { started: false, reason: ran.failed };
  if (slug) TaskLane.heard({ caller: { who: "YOU", from: name }, kind: "message", text, slug });
  return { started: true, ...(ran.key ? { key: ran.key } : {}) };
};

const start = (input: StartInput): Promise<Started> => {
  const session = lasting();
  return session ? wakeAndTell(session, input) : launch(input);
};

export const Assistant = { home, lasting, start };
