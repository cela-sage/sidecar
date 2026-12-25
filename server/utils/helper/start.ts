import { SidecarConfig } from "../../../lib/config.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelPost } from "../../../shared/types/channel.ts";
import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { Plain } from "../../../shared/utils/plain.ts";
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

interface Opening {
  project: Project;
  room: string;
  title: string;
  text: string;
  by: string;
}

interface Launching extends Pick<Opening, "project" | "title" | "by"> {
  prompt: string;
  /** Whether the prompt is the user's own words and nothing else. */
  isHis?: boolean;
}

interface Opened {
  helper: Helper;
  post: ChannelPost;
}

export interface HelperAgain {
  helper: Helper;
  by: string;
  text: string;
}

const TITLE_MAX = 60;

const launch = async ({ project, title, prompt, by, isHis = false }: Launching): Promise<string> => {
  const ran = await Roles.launch({
    seat: { role: "OA", project: project.key },
    cwd: project.folder,
    name: title,
    prompt,
    by,
    ...(by === "YOU" ? { isHis } : { from: by }),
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

// It starts before its post is written, so a start that fails leaves no job in the room.
const open = async ({ project, room, title, text, by }: Opening): Promise<Opened> => {
  const key = await launch({ project, title, prompt: text, by, isHis: by === "YOU" });
  if (by !== "YOU") HelperRoom.join({ room, key: by, role: "EA", title: "Chief of Staff" });
  HelperRoom.join({ room, key, role: "OA", title });
  const post = HelperThread.post({ room, by, text, to: key });
  const helper = HelperStore.put({
    id: post.id,
    room,
    project: project.key,
    title,
    keys: [key],
    phase: "working",
    startedAt: post.at,
  });
  return { helper, post };
};

/** Chief of Staff gives a long job to a little one, which works on it in a thread of its room. */
const byChief = async ({ session, title, brief }: HelperBrief): Promise<Helper> => {
  const { key, seat, who } = TaskCaller.of(session);
  if (who !== "EA" || !key) throw new Refusal("only a Chief of Staff has little ones", 2);
  const project = homeOf(seat?.project);
  const room = HelperRoom.of(project).slug;
  const { helper } = await open({ project, room, title, text: `**${title}**\n\n${brief}`, by: key });
  return helper;
};

const titleOf = (text: string): string => {
  const line = Plain.of(text.trim().split("\n")[0] ?? "");
  return line.length > TITLE_MAX ? `${line.slice(0, TITLE_MAX - 1).trimEnd()}…` : line || "A new job";
};

/** The user's own new thread in the room is a job too, with their words as its brief. */
const byUser = async ({
  project,
  room,
  text,
}: {
  project?: string;
  room: string;
  text: string;
}): Promise<ChannelPost> => {
  const { post } = await open({ project: homeOf(project), room, title: titleOf(text), text, by: "YOU" });
  return post;
};

const nameOf = (one: MessageAttachment): string => {
  if (one.kind === "file") return one.path;
  if (one.kind === "thread") return `the thread ${one.post} in #${one.channel}`;
  if (one.kind === "ticket") return `the ticket ${one.id}`;
  return one.kind === "agent" ? `the agent ${one.key}` : one.url;
};

// Its messages and files are all that was kept, so they are all the next one knows of the job.
const handover = ({ helper, by: asker, text }: HelperAgain): string => {
  const whoOf = (by: string): string => {
    if (by === "YOU") return SidecarConfig.userAtStart();
    return helper.keys.includes(by) ? "The little one before you" : "Chief of Staff";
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

export const HelperStarts = { again, byChief, byUser };
