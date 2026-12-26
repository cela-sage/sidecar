import { SidecarConfig } from "../../../lib/config.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Roles } from "../conversation/process/role.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { HelperRoom } from "./room.ts";
import { HelperStore } from "./store.ts";
import { HelperThread } from "./thread.ts";

export interface HelperBrief {
  session: string;
  title: string;
  brief: string;
}

interface Launching {
  project: Project;
  title: string;
  prompt: string;
  by: string;
}

export interface HelperAgain {
  helper: Helper;
  by: string;
  text: string;
}

const launch = async ({ project, title, prompt, by }: Launching): Promise<string> => {
  const ran = await Roles.launch({
    seat: { role: "OA", project: project.key },
    name: title,
    prompt,
    by,
    ...(by === "YOU" ? {} : { from: by }),
  });
  if ("failed" in ran) throw new Refusal(`no little one started: ${ran.failed}`);
  if (!ran.key) throw new Refusal("claude started a conversation Sidecar could not name, so no job was opened");
  return ran.key;
};

const homeOf = (key?: string): Project => {
  const project = Projects.find(key);
  if (!project?.folder) throw new Refusal("a little one works in a project's folder, and there is none here", 2);
  return project;
};

/**
 * A Project Lead gives a long job to a little one, which works on it in a thread of its room. It starts before its post
 * is written, so a start that fails leaves no job in the room.
 */
const byLead = async ({ session, title, brief }: HelperBrief): Promise<Helper> => {
  const { key: by, seat, who } = TaskCaller.of(session);
  if (who !== "PL" || !by) throw new Refusal("only a Project Lead has little ones", 2);
  const project = homeOf(seat?.project);
  const room = HelperRoom.of(project).slug;
  const text = `**${title}**\n\n${brief}`;
  const key = await launch({ project, title, prompt: text, by });
  HelperRoom.join({ room, key: by, role: "PL", title: "Project Lead" });
  HelperRoom.join({ room, key, role: "OA", title });
  const post = HelperThread.post({ room, by, text, to: key });
  return HelperStore.put({
    id: post.id,
    room,
    project: project.key,
    title,
    keys: [key],
    phase: "working",
    startedAt: post.at,
  });
};

const NAMED: { [K in MessageAttachment["kind"]]: (one: Extract<MessageAttachment, { kind: K }>) => string } = {
  agent: ({ key }) => `the agent ${key}`,
  colors: ({ domain }) => `the colors of #${domain}`,
  command: ({ command }) => `the command ${command}`,
  faces: ({ agent }) => `faces for ${agent}`,
  file: ({ path }) => path,
  link: ({ url }) => url,
  thread: ({ channel, post }) => `the thread ${post} in #${channel}`,
  ticket: ({ id }) => `the ticket ${id}`,
};

const nameOf = <K extends MessageAttachment["kind"]>(one: Extract<MessageAttachment, { kind: K }>): string =>
  NAMED[one.kind](one);

// Its messages and files are all that was kept, so they are all the next one knows of the job.
const handover = ({ helper, by: asker, text }: HelperAgain): string => {
  const whoOf = (by: string): string => {
    if (by === "YOU") return SidecarConfig.userAtStart();
    return helper.keys.includes(by) ? "The little one before you" : Faces.nameOf(by);
  };
  const messages = HelperThread.of(helper).map(({ by, text: said, attached = [] }) =>
    [`${whoOf(by)}: ${said}`, ...attached.map((one) => `(with ${nameOf(one)})`)].join("\n"),
  );
  return [
    `You take over the job "${helper.title}". The little one that did it went home, and these are all the messages of its thread:`,
    ...messages,
    `${whoOf(asker)} now writes in it, and this is yours to act on:`,
    text,
  ].join("\n\n");
};

/** Starts a new little one on a job whose last one went home. */
const again = async (asked: HelperAgain): Promise<Helper> => {
  const { helper, by } = asked;
  const { room, title } = helper;
  const key = await launch({ project: homeOf(helper.project), title, prompt: handover(asked), by });
  HelperRoom.join({ room, key, role: "OA", title });
  return { ...helper, keys: [...helper.keys, key] };
};

export const HelperStarts = { again, byLead };
