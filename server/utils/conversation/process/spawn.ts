import { setTimeout as sleep } from "node:timers/promises";
import * as Events from "../../../db/events.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Spawned, SpawnRequest } from "../../../../shared/types/conversation/spawn.ts";
import type { LeadRole, Project, TaskFile } from "../../../../shared/types/workstream/state.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Channels } from "../../channel/index.ts";
import type { Author } from "../../channel/reach.ts";
import { ChannelSync } from "../../channel/sync.ts";
import { Projects } from "../../project/index.ts";
import { Domains } from "../../project/domain.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { Raises } from "../../tasks/raises.ts";
import { Teams } from "../../tasks/teams.ts";
import { ProjectLeads } from "../../project/lead.ts";
import { Places } from "../../team/place.ts";
import { liveSessions } from "../list/index.ts";
import { refreshJobs } from "../list/jobs.ts";
import { deliver } from "../reach/inbox.ts";
import { LeadStarts } from "../row/lead-start.ts";
import { Roles } from "./role.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";

type Tier = "sonnet" | "opus" | "sl" | "al";

const TIERS: Record<Tier, { role: LeadRole; isRaised?: boolean }> = {
  sonnet: { role: "IC" },
  opus: { role: "IC", isRaised: true },
  sl: { role: "SL" },
  al: { role: "AL" },
};

const SEATS: Record<LeadRole, string> = {
  IC: "an Individual Contributor",
  SL: "the Solution Lead",
  AL: "the Accountable Lead",
};

const isTier = (word: string): word is Tier => Object.hasOwn(TIERS, word);

const parse = (text: string): { tier: Tier; prompt: string } => {
  const [, first = "", rest = ""] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(text.trim()) ?? [];
  const word = first.toLowerCase();
  const tier = isTier(word) ? word : undefined;
  const prompt = (tier ? rest : text).trim();
  if (!prompt) throw new Refusal("/spawn needs a prompt: /spawn [opus|sl|al] <prompt>", 2);
  return { tier: tier ?? "sonnet", prompt };
};

interface Handover {
  role: LeadRole;
  file: TaskFile;
  room: string;
  project: Project;
  prompt: string;
}

const handover = ({ role, file, room, project, prompt }: Handover): string =>
  [
    `I spawned you from Sidecar with /spawn, as ${SEATS[role]} on the workstream ${file.slug} of ${project.name}.`,
    `Its document is ${file.path}, and its channel is #${room}: read it with your \`${ChannelTool.READ.NAME}\` tool and speak in it with \`${ChannelTool.POST.NAME}\`.`,
    "My ask is below, and it is already posted there as your handover:",
    prompt,
  ].join("\n\n");

// The session registers seconds after launch, and the first channel read that sees it writes its join line.
const joined = async (slug: string, key: string): Promise<void> => {
  for (let tries = 0; tries < 20; tries++) {
    await sleep(500, undefined, { ref: false });
    if (!liveSessions().some((one) => one.key === key)) continue;
    ChannelSync.sync(slug);
    return void refreshJobs();
  }
};

interface Note {
  project: Project;
  what: string;
  key: string;
  prompt: string;
  slug?: string;
  domain?: string;
}

const tellLead = async ({ project, what, key, prompt, slug, domain }: Note): Promise<void> => {
  const lead = Roles.leadOf(project, domain);
  if (!lead) return;
  const text = `I just spawned ${what} (${key}) with /spawn from Sidecar. This is only a note, there is nothing for you to do. My ask to it:\n\n${prompt}`;
  const sent = await deliver({ key: lead.key, text, ...filled({ slug }), canWake: false });
  if (!sent.delivered) console.error(`[spawn] ${lead.name} did not take the note on ${key}: ${sent.reason}`);
};

const YOU: Author = { by: "YOU", who: "YOU" };

interface DomainLanding extends Pick<SpawnRequest, "name" | "voice"> {
  file: TaskFile;
  prompt?: string;
}

const landOnDomain = async ({ file, prompt, name, voice }: DomainLanding): Promise<Spawned> => {
  const home = Projects.find(file.task.project);
  if (!home?.folder) throw new Refusal(`#${file.slug} has no project folder to start a Domain Lead in`, 2);
  const lead = Roles.leadOf(home, file.task.domain);
  if (prompt) await Channels.post({ given: file.slug, author: YOU, text: lead ? `@${lead.key} ${prompt}` : prompt });
  if (lead) return { key: lead.key, landed: true };
  const { slug, title, description: covers } = file;
  const ran = await Roles.launch({
    seat: { role: "DL", ...Seating.placeOf(file, "DL") },
    prompt: prompt
      ? LeadStarts.landed({ slug, project: home.name, ask: prompt })
      : LeadStarts.welcomed({ slug, title, project: home.name, ...filled({ covers }) }),
    by: "YOU",
    isHis: true,
    ...filled({ face: name, voice }),
  });
  if ("failed" in ran) throw new Refusal(ran.failed);
  if (ran.key) void joined(file.slug, ran.key);
  return { ...filled({ key: ran.key }), landed: true };
};

const start = async ({ text = "", isNew, slug, project, name, voice }: SpawnRequest): Promise<Spawned> => {
  const file = slug ? TaskFiles.open(slug) : undefined;
  if (file && Workstreams.isArchived(file.task.state))
    throw new Refusal(`${file.slug} is archived, so restore it first`, 2);
  if (file && Workstreams.isDomain(file.task) && isNew) return landOnDomain({ file, ...filled({ name, voice }) });
  const { tier, prompt } = parse(text);
  const { role, isRaised } = TIERS[tier];
  if (file && Workstreams.isDomain(file.task)) return landOnDomain({ file, prompt, ...filled({ name, voice }) });
  if (file) Domains.demand(file);
  if (!file && role !== "IC")
    throw new Refusal(`${SEATS[role]} belongs to a workstream, so /spawn ${tier} needs one`, 2);
  const key = file?.task.project ?? project;
  const home = key ? Projects.find(key) : ProjectLeads.home();
  if (!home?.folder) throw new Refusal(`no project to start it in${key ? `: ${key}` : ""}`, 2);

  const seat = file ? Places.seatOf({ where: file, agent: Roles.agentOf(role) }) : { project: home.key };
  const { team } = seat;
  const raised = isRaised ? Seats.raised(team) : undefined;
  const { model, effort } = raised ?? Seats.termsOf(role, team);
  const told = raised ? Seats.toldRaised(raised) : seat.role === "IC" && Seats.toldAtStart(team);
  const room = file && ChannelSync.homeOf(file);
  const asked = file && room ? handover({ role, file, room, project: home, prompt }) : prompt;
  if (room) await Channels.post({ given: room, author: YOU, text: prompt });
  const capped = file && Workstreams.isTeam(file.task) && Teams.isCapped(role) ? role : undefined;
  const note =
    file && capped
      ? Teams.noteOf({
          team: file,
          seat: capped,
          held: Teams.heldBy({ team: file, sessions: liveSessions(), seat: capped }) + 1,
        })
      : undefined;
  const ran = await Roles.launch({
    seat,
    prompt: told ? `${asked}\n\n${told}` : asked,
    by: "YOU",
    isHis: true,
    model,
    effort,
    ...filled({ face: name }),
  });
  if ("failed" in ran) throw new Refusal(ran.failed);
  if (!ran.key) return {};
  if (raised && file) Raises.record({ file, caller: { who: "YOU" }, key: ran.key, ...filled({ team }) });

  const where = file ? `in the workstream ${file.slug}` : `in ${home.name}`;
  const what = `${file ? SEATS[role] : "a conversation"} on ${model} ${effort} ${where}`;
  if (room) void joined(room, ran.key);
  await tellLead({
    project: home,
    what,
    key: ran.key,
    prompt,
    ...(file ? { slug: file.slug } : {}),
    ...filled({ domain: file?.task.domain }),
  });
  return { key: ran.key, ...(file ? { role } : {}), ...filled({ note }) };
};

export const Spawn = { start };

export interface Spawn {
  key: string;
  by: string;
}

const record = ({ key, by }: Spawn): void => Events.publish({ topic: "session.spawned", key, data: { key, by } });

const spawners = (): Map<string, string> => {
  const found = new Map<string, string>();
  for (const one of Events.read(0, ["session.spawned"]).events) {
    if (one.topic === "session.spawned" && !found.has(one.data.key)) found.set(one.data.key, one.data.by);
  }
  return found;
};

export const Spawns = { record, spawners };
