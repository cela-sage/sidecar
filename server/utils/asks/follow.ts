import * as Events from "../../db/events.ts";
import type { Ask } from "../../../shared/types/asks.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { Topic } from "../../../shared/types/events.ts";
import { TaskFiles } from "../workstream/file.ts";
import { EscalationSource } from "./sources/escalation.ts";
import { FinishedSource } from "./sources/finished.ts";
import {
  BlockSource,
  LoginSource,
  PromptSource,
  QuestionSource,
  SetupSource,
  StoppedSource,
  UpdateSource,
} from "./sources/live.ts";
import { MentionSource } from "./sources/mention.ts";
import type { AskSource } from "./sources/source.ts";
import { Asks } from "./store.ts";

const SOURCES = {
  mention: MentionSource,
  escalation: EscalationSource,
  finished: FinishedSource,
  question: QuestionSource,
  prompt: PromptSource,
  block: BlockSource,
  stopped: StoppedSource,
  login: LoginSource,
  setup: SetupSource,
  update: UpdateSource,
} satisfies Record<string, AskSource>;

type SourceName = keyof typeof SOURCES;

const isSource = (name: string): name is SourceName => Object.hasOwn(SOURCES, name);

const EARLIER_MS = 7 * 86_400_000;
const FLUSH_MS = 50;
const SWEPT: SourceName[] = ["prompt", "stopped", "block"];

const FOLLOWED: Partial<Record<Topic, SourceName[]>> = {
  "channel.changed": ["mention"],
  "channel.raised": ["mention"],
  "task.changed": ["mention", "escalation", "finished"],
  "task.escalated": ["escalation"],
  "task.decided": ["escalation"],
  "question.changed": ["question", "prompt"],
  "blocked.changed": ["block"],
  "login.changed": ["login"],
  "claude.changed": ["update"],
  "setup.changed": ["setup"],
  "projects.changed": ["setup"],
  "conversation.changed": ["prompt", "stopped"],
  "agent.changed": ["prompt", "stopped"],
  "look.changed": ["mention"],
};

interface Run {
  name: SourceName;
  files: () => TaskFile[];
  slugs?: ReadonlySet<string>;
}

const run = ({ name, files, slugs }: Run): boolean => {
  const source: AskSource = SOURCES[name];
  const { open, settled = [] } = source.read(() => files().filter((file) => !slugs || slugs.has(file.slug)));
  const since = new Date(Date.now() - EARLIER_MS).toISOString();
  const recent = settled.filter(({ outcome }) => outcome.at >= since);
  if (!source.bySlug || !slugs) return Asks.sync({ kinds: source.kinds, open, settled: recent });
  return [...slugs]
    .map((slug) =>
      Asks.sync({
        kinds: source.kinds,
        slug,
        open: open.filter((one) => one.slug === slug),
        settled: recent.filter(({ seed }) => seed.slug === slug),
      }),
    )
    .some(Boolean);
};

// The live sources the sweep runs every few seconds never read the tickets, so the folder is read only for one that does.
const runAll = (names: Iterable<SourceName>, slugs?: ReadonlyMap<SourceName, Set<string>>): void => {
  let read: TaskFile[] | undefined;
  const files = (): TaskFile[] => (read ??= TaskFiles.all());
  let isChanged = false;
  for (const name of names) {
    try {
      isChanged = run({ name, files, slugs: slugs?.get(name) }) || isChanged;
    } catch (error) {
      console.error(`[asks] could not sync the ${name} asks`, error);
    }
  }
  if (isChanged) Asks.changed();
};

interface Pending {
  whole: Set<SourceName>;
  bySlug: Map<SourceName, Set<string>>;
}

const start = (): (() => void) => {
  Asks.prune();
  runAll(Object.keys(SOURCES).filter(isSource));
  const topics = Object.keys(FOLLOWED).filter(Events.isTopic);
  let offset = Events.end();
  let pending: Pending = { whole: new Set(), bySlug: new Map() };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = (): void => {
    timer = undefined;
    const { whole, bySlug } = pending;
    pending = { whole: new Set(), bySlug: new Map() };
    runAll(whole);
    runAll(bySlug.keys(), bySlug);
  };
  const stop = Events.subscribe(() => {
    const slice = Events.read(offset, topics);
    offset = slice.offset;
    for (const event of slice.events) {
      const slug = "slug" in event.data && typeof event.data.slug === "string" ? event.data.slug : undefined;
      for (const name of FOLLOWED[event.topic] ?? []) {
        if (SOURCES[name].bySlug && slug) pending.bySlug.set(name, (pending.bySlug.get(name) ?? new Set()).add(slug));
        else pending.whole.add(name);
      }
    }
    if (pending.whole.size || pending.bySlug.size) timer ??= setTimeout(flush, FLUSH_MS);
  });
  return () => {
    stop();
    clearTimeout(timer);
  };
};

const sweep = (): void => runAll(SWEPT);

const LIVE: SourceName[] = ["question", "prompt", "block", "stopped", "login", "setup", "update"];

// A source changed a moment ago may not have its row yet, so a miss syncs the live sources once before it answers.
const find = (id: string): Ask | undefined => {
  const ask = Asks.get(id);
  if (ask) return ask;
  runAll(LIVE);
  return Asks.get(id);
};

export const AskFollow = { find, start, sweep };
