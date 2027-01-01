import { SidecarConfig } from "../../../lib/config.ts";
import { Pace } from "../../../lib/pace.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Roles, type Launched } from "../conversation/process/role.ts";
import { Leads } from "../team/lead.ts";
import { TaskNotes } from "../workstream/notes.ts";

export interface HandoffInput {
  file: TaskFile;
  project: Project;
}

export interface Handed {
  lead?: string;
  starts?: true;
}

const UNDO_MS = 8000;
const SETTLE_MS = 60_000;
const SEEN_MS = 500;
const pending = new Map<string, ReturnType<typeof setTimeout>>();

const later = (id: string, run: () => Promise<unknown>): void => {
  clearTimeout(pending.get(id));
  pending.set(
    id,
    setTimeout(() => {
      pending.delete(id);
      void run();
    }, UNDO_MS),
  );
};

const cancel = (id: string): void => {
  clearTimeout(pending.get(id));
  pending.delete(id);
};

const send = async ({
  key,
  name,
  text,
  slug,
}: {
  key: string;
  name: string;
  text: string;
  slug: string;
}): Promise<void> => {
  const sent = await deliver({ key, text, slug });
  if (!sent.delivered) console.error(`sidecar: ${name} did not take ${slug}: ${sent.reason}`);
};

interface LeadAsk {
  file: TaskFile;
  project: Project;
  text: string;
}

const started = Pace.kept<Promise<Launched>>(SETTLE_MS);

const leadOf = ({ file, project }: HandoffInput): LiveSession | undefined =>
  Leads.inProject({ project: project.key, ...filled({ domain: file.task.domain }) }, liveSessions());

const tell = (lead: LiveSession, { file: { slug }, text }: LeadAsk): Promise<void> =>
  send({ key: lead.key, name: Seated.nameOf(lead), text, slug });

// A lead is listed a while after it starts, so a ticket that comes meanwhile waits for that one and starts no other.
const startLead = async (asked: LeadAsk): Promise<void> => {
  const { file, project, text } = asked;
  const { slug, task } = file;
  const { domain = "" } = task;
  const place = `${project.key}/${domain}`;
  let isOpening = false;
  const ran = await started.of(place, () => {
    isOpening = true;
    return Roles.launch({ seat: { role: "DL", project: project.key, domain }, prompt: text, by: "YOU" });
  });
  if ("failed" in ran) {
    started.drop(place);
    console.error(`sidecar: no Domain Lead started for ${slug}: ${ran.failed}`);
    return TaskNotes.noLead({ slug, why: ran.failed });
  }
  const name = `the Domain Lead of ${domain}`;
  if (!isOpening && ran.key) {
    await Pace.until(() => !!leadOf(asked), { every: SEEN_MS, within: SETTLE_MS });
    await send({ key: ran.key, name, text, slug });
  }
  TaskNotes.heard({ caller: { who: "YOU", from: name }, kind: "message", text, slug });
};

const hand = (asked: LeadAsk): Promise<void> => {
  const lead = leadOf(asked);
  return lead ? tell(lead, asked) : startLead(asked);
};

const schedule = ({ file, project }: HandoffInput): Handed => {
  cancel(file.slug);
  if (!project.folder) return {};
  const lead = leadOf({ file, project });
  if (!lead && !file.task.domain) {
    TaskNotes.noLead({ slug: file.slug, why: `no Domain Lead runs on ${project.name}, so put it in a domain first` });
    return {};
  }
  const text = `You're the Domain Lead of ${project.name}. ${SidecarConfig.user()} put ${file.title} on it from the Desk, it's ${file.path}. Assess it, then spawn an Individual Contributor or fold it into one already running. Your \`task\` tool reads its history.`;
  later(file.slug, () => hand({ file, project, text }));
  return lead ? { lead: Seated.nameOf(lead) } : { starts: true };
};

export const DeskHandoff = { cancel, schedule };
