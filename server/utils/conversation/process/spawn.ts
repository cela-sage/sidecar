import { setTimeout as sleep } from "node:timers/promises";
import * as Events from "../../../db/events.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Spawned, SpawnRequest } from "../../../../shared/types/conversation/spawn.ts";
import type { LeadRole, Project, TaskFile } from "../../../../shared/types/workstream/state.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import { Channels } from "../../channel/index.ts";
import type { Author } from "../../channel/reach.ts";
import { ChannelSync } from "../../channel/sync.ts";
import { Projects } from "../../project/index.ts";
import { Domains } from "../../project/domain.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { Raises } from "../../tasks/raises.ts";
import { Teams } from "../../tasks/teams.ts";
import { Leads } from "../../team/lead.ts";
import { Places } from "../../team/place.ts";
import { liveSessions } from "../list/index.ts";
import { refreshJobs } from "../list/jobs.ts";
import { deliver } from "../reach/inbox.ts";
import { LeadStarts } from "../row/lead-start.ts";
import { Roles } from "./role.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";

type Tier = "sonnet" | "opus" | "al";

const TIERS: Record<Tier, { role: LeadRole; isRaised?: boolean }> = {
  sonnet: { role: "IC" },
  opus: { role: "IC", isRaised: true },
  al: { role: "AL" },
};

const SEATS: Record<LeadRole, string> = {
  IC: "an Individual Contributor",
  AL: "the Accountable Lead",
};

const isTier = (word: string): word is Tier => Object.hasOwn(TIERS, word);

const parse = (text: string): { tier: Tier; prompt: string } => {
  const [, first = "", rest = ""] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(text.trim()) ?? [];
  const word = first.toLowerCase();
  const tier = isTier(word) ? word : undefined;
  const prompt = (tier ? rest : text).trim();
  if (!prompt) throw new Refusal("/spawn needs a prompt: /spawn [opus|al] <prompt>", 2);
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
  slug: string;
  domain?: string;
}

const tellLead = async ({ project, what, key, prompt, slug, domain }: Note): Promise<void> => {
  const lead = Leads.inProject({ project: project.key, ...filled({ domain }) }, liveSessions());
  if (lead?.presence !== "online") return;
  const text = `I just spawned ${what} (${key}) with /spawn from Sidecar. This is only a note, there is nothing for you to do. My ask to it:\n\n${prompt}`;
  const sent = await deliver({ key: lead.key, text, slug, canWake: false });
  if (!sent.delivered) console.error(`[spawn] ${Seated.nameOf(lead)} did not take the note on ${key}: ${sent.reason}`);
};

const YOU: Author = { by: "YOU", who: "YOU" };

interface DomainLanding extends Pick<SpawnRequest, "name" | "voice"> {
  file: TaskFile;
  prompt?: string;
}

const landOnDomain = async ({ file, prompt, name, voice }: DomainLanding): Promise<Spawned> => {
  const home = Projects.find(file.task.project);
  if (!home?.folder) throw new Refusal(`#${file.slug} has no project folder to start a Domain Lead in`, 2);
  const [lead] = Leads.of(file, liveSessions());
  if (prompt) await Channels.post({ given: file.slug, author: YOU, text: lead ? `@${lead.key} ${prompt}` : prompt });
  if (lead) return { key: lead.key };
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
  return filled({ key: ran.key });
};

const start = async ({ text = "", isNew, slug, name, voice }: SpawnRequest): Promise<Spawned> => {
  if (!slug) throw new Refusal("/spawn starts an agent in a team, so send it from a chat or a channel of that team", 2);
  const file = TaskFiles.open(slug);
  if (Workstreams.isArchived(file.task.state)) throw new Refusal(`${file.slug} is archived, so restore it first`, 2);
  if (Workstreams.isDomain(file.task) && isNew) return landOnDomain({ file, ...filled({ name, voice }) });
  const { tier, prompt } = parse(text);
  const { role, isRaised } = TIERS[tier];
  if (Workstreams.isDomain(file.task)) return landOnDomain({ file, prompt, ...filled({ name, voice }) });
  Domains.demand(file);
  const home = Projects.find(file.task.project);
  if (!home?.folder) throw new Refusal(`#${file.slug} has no project folder to start an agent in`, 2);

  const seat = Places.seatOf({ where: file, agent: Roles.agentOf(role) });
  const { team } = seat;
  const raised = isRaised ? Seats.raised(team) : undefined;
  const { model, effort } = raised ?? Seats.termsOf(role, team);
  const told = raised ? Seats.toldRaised(raised) : role === "IC" && Seats.toldAtStart(team);
  const room = ChannelSync.homeOf(file);
  const asked = room ? handover({ role, file, room, project: home, prompt }) : prompt;
  if (room) await Channels.post({ given: room, author: YOU, text: prompt });
  const note =
    Workstreams.isTeam(file.task) && Teams.isCapped(role)
      ? Teams.noteOf({
          team: file,
          seat: role,
          held: Teams.heldBy({ team: file, sessions: liveSessions(), seat: role }) + 1,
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
  if (!ran.key) return { role };
  if (raised) Raises.record({ file, caller: { who: "YOU" }, key: ran.key, ...filled({ team }) });

  if (room) void joined(room, ran.key);
  await tellLead({
    project: home,
    what: `${SEATS[role]} on ${model} ${effort} in the workstream ${file.slug}`,
    key: ran.key,
    prompt,
    slug: file.slug,
    ...filled({ domain: file.task.domain }),
  });
  return { key: ran.key, role, ...filled({ note }) };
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
