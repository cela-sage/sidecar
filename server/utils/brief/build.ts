import { orderBy } from "es-toolkit";
import { ProjectPurpose } from "../../../lib/project/purpose.ts";
import type { Brief as BriefShape, BriefCard, BriefDigest, BriefWaiting } from "../../../shared/types/brief.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Projects } from "../project/index.ts";
import { ChiefOfStaff } from "../chief.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { TaskFiles } from "../workstream/file.ts";
import { BriefCards } from "./cards.ts";
import { ChannelDigest, type ChannelWindow } from "./digest.ts";
import { BriefWaits } from "./waiting.ts";

export interface BriefInput {
  since?: string;
  reader?: string;
}

const DECISION_DAYS = 7;
const DAY_MS = 86_400_000;

const sinceOf = (date?: string): Date =>
  date ? new Date(`${date}T00:00:00`) : new Date(Date.now() - DECISION_DAYS * DAY_MS);

const nowText = (): string => {
  const now = new Date();
  const when = now.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" });
  return `${when}, ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
};

const unassigned = (): Project => ({ key: "", name: "No project", token: "", folder: "", folders: [] });

interface CardSources {
  files: TaskFile[];
  sessions: LiveSession[];
  prompts: Map<string, BriefWaiting[]>;
  digests: Map<string, BriefDigest>;
  windows: ChannelWindow[];
  sinceIso: string;
}

const cardOf = (project: Project, { files, sessions, prompts, digests, windows, sinceIso }: CardSources): BriefCard => {
  const own = files.filter((one) => (one.task.project ?? "") === project.key);
  const open = own.filter((one) => !Workstreams.isArchived(one.task.state));
  const purpose = project.key ? ProjectPurpose.of(project) : undefined;
  const channels = windows.filter((one) => open.some((file) => file.slug === one.slug));
  return {
    ...(project.key ? { key: project.key, token: project.token } : {}),
    name: project.name,
    ...(purpose ? { purpose: purpose.text, purposeSource: purpose.source } : {}),
    accountable: project.key ? BriefCards.accountableOf(project, sessions) : [],
    ...BriefCards.groupedOf({ files: open, sessions, project: project.key }),
    waiting: [...open.flatMap(BriefWaits.ofWorkstream), ...(prompts.get(project.key) ?? [])],
    decisions: orderBy(
      own.flatMap((file) => BriefWaits.decisionsOf(file, sinceIso)),
      ["at"],
      ["desc"],
    ),
    digests: channels.flatMap((one) => (one.posts.length ? (digests.get(one.slug) ?? []) : [])),
    quiet: channels.filter((one) => !one.posts.length && one.lastLine).map((one) => one.slug),
  };
};

const hasContent = (card: BriefCard): boolean =>
  !!card.key || card.workstreams.length + card.waiting.length + card.decisions.length > 0;

// A Chief of Staff reads its own project and the unassigned tickets, and any other reader, a terminal too, every project.
const projectsFor = (sessions: LiveSession[], reader?: string): Project[] => {
  const seat = reader ? sessions.find((one) => one.key === reader)?.seat : undefined;
  const all = Projects.list();
  return seat?.role === "EA" ? all.filter((one) => one.key === seat.project) : all;
};

const of = async ({ since, reader }: BriefInput = {}): Promise<BriefShape> => {
  const sessions = liveSessions();
  const projects = projectsFor(sessions, reader);
  const keys = new Set(["", ...projects.map((one) => one.key)]);
  const files = TaskFiles.all().filter((one) => keys.has(one.task.project ?? ""));
  const sinceDate = sinceOf(since);
  const channels = files.filter((one) => !Workstreams.isArchived(one.task.state) && !Workstreams.isTicket(one.task));
  const chiefs = new Map(channels.map((one) => [one.slug, ChiefOfStaff.lasting(one.task.project, sessions)?.key]));
  const windows = channels.map((one) => ChannelDigest.windowOf(one, chiefs.get(one.slug)));
  const fresh = windows.filter((one) => one.posts.length);
  const written = await ChannelDigest.all(fresh);
  if (reader) {
    const read = fresh.filter((one) => chiefs.get(one.slug) === reader);
    ChannelDigest.markRead({ windows: read, reader, digests: written });
  }
  const sources: CardSources = {
    files,
    sessions,
    prompts: BriefWaits.promptsOf(sessions),
    digests: new Map(written.map((one) => [one.slug, one])),
    windows,
    sinceIso: sinceDate.toISOString(),
  };
  const cards = [...projects, unassigned()].map((project) => cardOf(project, sources)).filter(hasContent);
  return { now: nowText(), since: sinceDate.toISOString(), cards };
};

export const Brief = { of };
