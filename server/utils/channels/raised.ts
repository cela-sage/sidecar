import * as Events from "../../db/events.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Asks } from "../asks/store.ts";
import { TaskFiles } from "../tasks/file.ts";
import { ChannelFold } from "./fold.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync } from "./sync.ts";

interface Raised {
  archived: Set<string>;
  counts: Map<string, number>;
  offset: number;
}

interface CountInput {
  slug: string;
  archived: Set<string>;
  settled: Set<string>;
}

let kept: Raised | undefined;

const countOf = ({ slug, archived, settled }: CountInput): number =>
  archived.has(slug) ? 0 : ChannelFold.raisedOf(ChannelFold.fold(ChannelStore.read(slug), settled)).length;

const counted = (): Raised => {
  const offset = Events.end();
  const files = TaskFiles.all();
  const archived = new Set(files.flatMap((one) => (Workstreams.isArchived(one.task.state) ? [one.slug] : [])));
  const settled = Asks.settledPosts();
  const counts = new Map(ChannelSync.rooms(files).map((slug) => [slug, countOf({ slug, archived, settled })]));
  return { archived, counts, offset };
};

const caughtUp = ({ archived, counts, offset }: Raised): Raised => {
  const slice = Events.read(offset, ["channel.changed", "task.changed"]);
  const touched = new Set<string>();
  for (const one of slice.events) {
    if (one.topic === "channel.changed") touched.add(one.data.slug);
    if (one.topic !== "task.changed") continue;
    const { slug, state } = one.data;
    if (Workstreams.isArchived(state)) archived.add(slug);
    else archived.delete(slug);
    if (counts.has(slug)) touched.add(slug);
  }
  const settled = touched.size ? Asks.settledPosts() : new Set<string>();
  for (const slug of touched) counts.set(slug, countOf({ slug, archived, settled }));
  return { archived, counts, offset: slice.offset };
};

// Folding every channel on each call took up to a second, so the counts are kept and the event log moves them.
const summary = (): Record<string, { raised: number }> => {
  kept = kept ? caughtUp(kept) : counted();
  return Object.fromEntries([...kept.counts].map(([slug, raised]) => [slug, { raised }]));
};

export const ChannelRaised = { summary };
