import { SidecarConfig } from "../../../lib/config.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Roles } from "../conversation/process/role.ts";
import { TaskNotes } from "../workstream/notes.ts";

export interface HandoffInput {
  file: TaskFile;
  project: Project;
}

export interface LeadInput extends HandoffInput {
  key: string;
  title: string;
}

export interface Handed {
  lead?: string;
  starts?: true;
}

const UNDO_MS = 8000;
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

const schedule = ({ file, project }: HandoffInput): Handed => {
  cancel(file.slug);
  if (!project.folder) return {};
  const { domain } = file.task;
  const lead = Roles.leadOf(project, domain);
  const text = `You're the Domain Lead of ${project.name}. ${SidecarConfig.user()} put ${file.title} on it from the Desk, it's ${file.path}. Assess it, then spawn an Individual Contributor or fold it into one already running. sidecar task ${file.slug} has its history.`;
  if (lead) {
    later(file.slug, () => send({ ...lead, text, slug: file.slug }));
    return { lead: lead.name };
  }
  if (!domain) {
    TaskNotes.noLead({ slug: file.slug, why: `no Domain Lead runs on ${project.name}, so put it in a domain first` });
    return {};
  }
  later(file.slug, async () => {
    const ran = await Roles.launch({
      seat: { role: "DL", project: project.key, domain },
      prompt: text,
      by: "YOU",
    });
    if ("failed" in ran) {
      console.error(`sidecar: no Domain Lead started for ${file.slug}: ${ran.failed}`);
      return TaskNotes.noLead({ slug: file.slug, why: ran.failed });
    }
    TaskNotes.heard({
      caller: { who: "YOU", from: `the Domain Lead of ${domain}` },
      kind: "message",
      text,
      slug: file.slug,
    });
  });
  return { starts: true };
};

const leadId = (slug: string, key: string): string => `${slug}:${key}`;

// A conversation made an Individual Contributor by a drop was never started as that agent, so the message hands it the file that defines the role.
const lead = ({ file, project, key, title }: LeadInput): void => {
  const role = Roles.fileOf("IC");
  const text = [
    `You're now an Individual Contributor of ${file.title} on ${project.name}.`,
    role
      ? `Your role is ${role}: read it first and work by it from here.`
      : "Work as its Individual Contributor from here.",
    `The task is ${file.path}, and sidecar task ${file.slug} has its history and the verbs that move it.`,
  ].join(" ");
  later(leadId(file.slug, key), async () => {
    TaskNotes.heard({ caller: { who: "YOU", from: title }, kind: "message", text, slug: file.slug });
    await send({ key, name: title, text, slug: file.slug });
  });
};

export const DeskHandoff = {
  cancel,
  cancelLead: (slug: string, key: string): void => cancel(leadId(slug, key)),
  lead,
  schedule,
};
