import { homedir } from "node:os";
import z from "zod";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import type { Started } from "../../../shared/types/assistant.ts";
import type { Project } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Projects } from "../projects.ts";
import { TaskLane } from "../tasks/lane.ts";
import { Roles } from "./roles.ts";

export interface StartInput {
  text: string;
  typed?: string;
  slug?: string;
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

// Named from the start, because a conversation with no title gets a forced extra turn after its answer to name itself.
const start = async ({ text, typed = text, slug }: StartInput): Promise<Started> => {
  const { agent = Roles.agentOf("EA") } = settings();
  const where = home();
  const prompt = slug ? `While reading the task ${slug}:\n\n${text}` : text;
  const seat = `[${where?.token ?? "sidecar"}] EA`;
  const subject = Titles.subjectOf(typed);
  const ran = await Roles.launch({
    agent,
    cwd: where?.folder ?? homedir(),
    prompt,
    by: "YOU",
    ...(subject ? { name: `${seat} ${subject}` } : {}),
  });
  if ("failed" in ran) return { started: false, reason: ran.failed };
  if (slug) TaskLane.heard({ caller: { who: "YOU", from: seat }, kind: "message", text, slug });
  return { started: true, ...(ran.key ? { key: ran.key } : {}) };
};

export const Assistant = { home, start };
