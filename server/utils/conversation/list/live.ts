import type { AgentFace, LiveSession } from "../../../../shared/types/conversation/status.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import { sessionOrder } from "../../../../shared/utils/conversation/order.ts";
import { ClaudeVersion } from "../../../../shared/utils/claude.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Projects } from "../../../../lib/project/store.ts";
import { ClaudeBook } from "../../claude/book.ts";
import { ClaudeUpdate } from "../../claude/update.ts";
import { Agents } from "../turn/agents.ts";
import { artifactsOf, keysWithArtifacts } from "../../artifact/list.ts";
import { sessionColor } from "./color.ts";
import { Faces } from "./avatar.ts";
import { agentView, jobOnDisk, jobs, type JobEntry } from "./jobs.ts";
import { Latest } from "./latest.ts";
import { Moves } from "./move.ts";
import { Presences } from "./presence.ts";
import { conversationsHome, isKey, keyOf } from "./paths.ts";
import { liveEntries, type RegistryEntry } from "./registry.ts";
import { Rewindable } from "../process/rewind.ts";
import { ProjectHome } from "../../project/home.ts";
import { Seating } from "../../team/seating.ts";
import { cwdFromSlug } from "./slug.ts";
import { listDir } from "../../../../lib/file.ts";
import { customTitleOf } from "./title.ts";
import { identityOf, transcriptOf, type TranscriptIdentity, type TranscriptRef } from "./transcripts.ts";

export interface RealNameOptions {
  candidate?: string;
  key: string;
  id: string;
}

// The rejected build rendered a bare hex id as a title; a name that IS the id is not a name.
export const realName = ({ candidate, key, id }: RealNameOptions): string | undefined => {
  if (!candidate) return undefined;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed === key || trimmed === id || /^[0-9a-f]{8}$/.test(trimmed)) return undefined;
  return trimmed;
};

const seenKeys = (): string[] => listDir(conversationsHome()).filter(isKey);

interface Sources {
  entry?: RegistryEntry;
  job?: JobEntry;
  ref?: TranscriptRef;
  view?: Set<string>;
  agent?: AgentFace;
}

// A running process lists the name it started with until its turn ends, so its transcript holds the title in force.
const build = (key: string, { entry, job, ref, view, agent }: Sources): LiveSession | undefined => {
  const id = job?.id || entry?.id || ref?.id;
  if (!id) return undefined;
  const identity: TranscriptIdentity = ref ? identityOf(ref) : { names: [] };
  const cwd = job?.cwd || entry?.cwd || identity.cwd || (ref ? cwdFromSlug(ref.slug) : undefined);
  if (!cwd) return undefined;
  const presence = Presences.of({ entry, job });
  const title = presence === "online" && ref ? customTitleOf(ref) : undefined;
  const status = entry?.status ?? job?.status;
  const isWaiting = status === "waiting";
  const installed = ClaudeUpdate.installedVersion();
  const isBehind = !!job && !!installed && !!entry?.version && ClaudeVersion.isNewer(installed, entry.version);
  return {
    id,
    key,
    name: [title, job?.name, entry?.name, ...identity.names]
      .map((candidate) => realName({ candidate, key, id }))
      .find(Boolean),
    cwd,
    folder: ProjectHome.shownFor(cwd),
    presence,
    color: sessionColor(key),
    artifacts: artifactsOf(key),
    agents: ref ? Agents.of(ref) : undefined,
    status,
    ...(isWaiting && entry?.statusUpdatedAt ? { waitingSince: entry.statusUpdatedAt } : {}),
    ...(entry?.status === "waiting" && entry.waitingFor ? { waitingFor: entry.waitingFor } : {}),
    ...(isWaiting && job?.needs ? { needs: job.needs } : {}),
    gitBranch: identity.gitBranch,
    lastActive: Math.round(Math.max(entry?.updatedAt || 0, ref?.mtimeMs || 0, job?.startedAt || 0)) || undefined,
    lane: job?.lane,
    detail: job?.detail,
    archived: job ? undefined : true,
    startedAt: job?.startedAt,
    ...(view ? { inView: view.has(key) } : {}),
    ...filled({ agent }),
    ...(isBehind ? { restartsOn: installed } : {}),
    ...(Rewindable.is(job) ? { canRewind: true as const } : {}),
  };
};

// A running conversation Sidecar seated gets a face, dealt from its project's set. A Project Lead has one before it first runs.
const withFace = (session: LiveSession): LiveSession => {
  const { seat } = session;
  if (session.agent || !seat || Seated.isCalled(seat)) return session;
  if (session.presence !== "online" && seat.role !== "PL") return session;
  const token = Projects.find(seat.project)?.token ?? "";
  return { ...session, agent: Faces.draw({ key: session.key, project: token }) };
};

type Scope = "all" | "live" | "seated";

export interface SessionsQuery {
  scope?: Scope;
  key?: string;
  /** Lists these alone, whatever the scope. */
  only?: string[];
}

// `live` is what can still change: processes and jobs, plus the conversation on screen.
// `seated` keeps, of everything `all` lists, only conversations with a seat, for a sweep that wakes an offline lead or agent.
export const liveSessions = ({ scope = "all", key, only }: SessionsQuery = {}): LiveSession[] => {
  const entries = new Map(liveEntries().map((entry) => [keyOf(entry.id), entry]));
  const running = new Map(jobs().map((job) => [job.key, job]));
  const view = agentView();
  const faces = Faces.all();
  const seats = Seating.all();
  const known = (): Set<string> => new Set([...keysWithArtifacts(), ...seenKeys()]);
  const beyond: Record<Scope, () => Iterable<string>> = {
    all: known,
    live: () => [],
    seated: () => [...known()].filter((one) => seats.has(one)),
  };
  const keys = new Set<string>(only ?? [...running.keys(), ...entries.keys(), ...beyond[scope]()]);
  if (key) keys.add(key);
  const left = Moves.left();
  const out: LiveSession[] = [];
  for (const one of keys) {
    if (left.has(one) && !entries.has(one)) continue;
    const job = running.get(one) ?? (entries.has(one) ? jobOnDisk(one) : undefined);
    const sources = { entry: entries.get(one), job, ref: transcriptOf(one), view };
    const session = build(one, { ...sources, agent: faces.get(one) });
    const seat = seats.get(one);
    const latest = seat && sources.ref ? Latest.of(sources.ref) : undefined;
    if (session) out.push(withFace({ ...session, ...filled({ seat, latest }) }));
  }
  return out.sort(sessionOrder);
};

export const sessionOf = (key: string, scope?: Scope): LiveSession | undefined =>
  liveSessions({ key, ...filled({ scope }) }).find((one) => one.key === key);

/** Who is awake, with each agent that sleeps only until its restart is over, so its worktree stays. */
export const onlineKeys = (): Set<string> => {
  const online = liveSessions({ scope: "live" }).filter(({ presence }) => presence === "online");
  return new Set([...online, ...ClaudeBook.away()].map(({ key }) => key));
};
