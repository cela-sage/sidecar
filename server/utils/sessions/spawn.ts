import { setTimeout as sleep } from "node:timers/promises";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Spawned, SpawnRequest } from "../../../shared/types/spawn.ts";
import type { LeadRole, Project } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Channels } from "../channels/index.ts";
import { ChannelSync } from "../channels/sync.ts";
import { Projects } from "../projects.ts";
import { TaskFiles } from "../tasks/file.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { Assistant } from "./assistant.ts";
import { liveSessions } from "./index.ts";
import { deliver } from "./inbox.ts";
import { Roles } from "./roles.ts";

type Tier = "sonnet" | "opus" | "sl";

const TIERS: Record<Tier, { role: LeadRole; model: string }> = {
  sonnet: { role: "IC", model: "sonnet" },
  opus: { role: "IC", model: "opus" },
  sl: { role: "SL", model: "opus" },
};

const SEATS: Record<LeadRole, string> = { IC: "an Individual Contributor", SL: "the Solution Lead" };

const isTier = (word: string): word is Tier => Object.hasOwn(TIERS, word);

const parse = (text: string): { tier: Tier; prompt: string } => {
  const [, first = "", rest = ""] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(text.trim()) ?? [];
  const word = first.toLowerCase();
  const tier = isTier(word) ? word : undefined;
  const prompt = (tier ? rest : text).trim();
  if (!prompt) throw new Refusal("/spawn needs a prompt: /spawn [opus|sl] <prompt>", 2);
  return { tier: tier ?? "sonnet", prompt };
};

interface Handover {
  role: LeadRole;
  file: TaskFile;
  project: Project;
  prompt: string;
}

const handover = ({ role, file, project, prompt }: Handover): string =>
  [
    `I spawned you from the sidecar with /spawn, as ${SEATS[role]} on the workstream ${file.slug} of ${project.name}.`,
    `Its document is ${file.path}, and its channel is #${file.slug}: read it with \`sidecar task ${file.slug} channel\` and speak in it with \`sidecar task ${file.slug} post "<text>"\`. Title yourself with \`--task ${file.slug}\` so you stay in the channel.`,
    "My ask is below, and it is already posted there as your handover:",
    prompt,
  ].join("\n\n");

// A join line is written by the first channel read that sees the session, which registers seconds after launch.
const joined = async (slug: string, key: string): Promise<void> => {
  for (let tries = 0; tries < 20; tries++) {
    await sleep(500, undefined, { ref: false });
    if (liveSessions().some((one) => one.key === key)) return void ChannelSync.sync(slug);
  }
};

interface Note {
  project: Project;
  what: string;
  key: string;
  prompt: string;
  slug?: string;
}

const tellLead = async ({ project, what, key, prompt, slug }: Note): Promise<void> => {
  const lead = Roles.leadOf(project);
  if (!lead) return;
  const text = `I just spawned ${what} (${key}) with /spawn from the sidecar. This is only a note, there is nothing for you to do. My ask to it:\n\n${prompt}`;
  const sent = await deliver({ key: lead.key, text, ...(slug ? { slug } : {}), canWake: false });
  if (!sent.delivered) console.error(`[spawn] ${lead.name} did not take the note on ${key}: ${sent.reason}`);
};

const start = async ({ text, slug, project }: SpawnRequest): Promise<Spawned> => {
  const { tier, prompt } = parse(text);
  const { role, model } = TIERS[tier];
  const file = slug ? TaskFiles.open(slug) : undefined;
  if (file && Workstreams.isArchived(file.task.state))
    throw new Refusal(`${file.slug} is archived, so restore it first`, 2);
  if (!file && role === "SL") throw new Refusal("a Solution Lead belongs to a workstream, so /spawn sl needs one", 2);
  const key = file?.task.project ?? project;
  const home = key ? Projects.find(key) : Assistant.home();
  if (!home?.folder) throw new Refusal(`no project to start it in${key ? `: ${key}` : ""}`, 2);

  const was = Titles.subjectOf(prompt);
  const name = file
    ? Titles.asLead({ was, token: home.token, slug: file.slug, role })
    : Titles.inProject({ was, token: home.token });
  if (file) await Channels.post({ given: file.slug, author: { by: "YOU", who: "YOU" }, text: prompt });
  const ran = await Roles.launch({
    ...(file ? { agent: Roles.agentOf(role) } : {}),
    cwd: home.folder,
    prompt: file ? handover({ role, file, project: home, prompt }) : prompt,
    by: "YOU",
    name,
    model,
    effort: "xhigh",
  });
  if ("failed" in ran) throw new Refusal(ran.failed);
  if (!ran.key) return {};

  const where = file ? `in the workstream ${file.slug}` : `in ${home.name}`;
  const what = `${file ? SEATS[role] : "a conversation"} on ${model} xhigh ${where}`;
  if (file) void joined(file.slug, ran.key);
  await tellLead({ project: home, what, key: ran.key, prompt, ...(file ? { slug: file.slug } : {}) });
  return { key: ran.key, ...(file ? { role } : {}) };
};

export const Spawn = { start };
