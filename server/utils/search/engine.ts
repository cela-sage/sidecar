import { existsSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { SearchAnswer, SearchAsk, SearchState } from "../../../shared/types/search.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Embedder, type Embed, type Model } from "./embedder.ts";
import { closestOf, groupsOf } from "./groups.ts";
import { SearchSource } from "./source.ts";
import { SearchStore } from "./store.ts";
import { SearchTerms } from "./terms.ts";
import { Vectors } from "./vectors.ts";
import { SearchWords } from "./words.ts";

const BATCH = 16;
const NEIGHBOURS = 100;
const CLOSEST = 3;
const MIN_MEANING_CHARS = 3;
const FLUSH_MS = 300;
const AGENTS_MS = 5000;
const KIND = "search-index";
const STAMP = "model";
const Stamp = z.object({ name: z.string(), dimensions: z.number() });
const SHAPE_KEY = "shape";
const SHAPE = 2;
const FOLLOWED = [
  "channel.changed",
  "task.changed",
  "task.decided",
  "session.spawned",
  "session.moved",
  "agent.changed",
  "conversation.changed",
] as const;

const DEFAULT_MODEL: Model = {
  name: "Xenova/bge-small-en-v1.5",
  dimensions: 384,
  floor: 0.445,
  queryPrefix: "Represent this sentence for searching relevant passages: ",
};

let model: Model | undefined;
const modelOf = (): Model => (model ??= SidecarConfig.read().searchModel ?? DEFAULT_MODEL);

let state: SearchState = { phase: "model", loaded: 0, total: 0 };
let embed: Embed | undefined;
let filling: Promise<void> | undefined;
let isAgain = false;
let isStarted = false;

const prepare = async (setting: Model): Promise<Embed> => {
  await Vectors.load();
  const kept = Documents.get({ kind: KIND, key: STAMP, schema: Stamp });
  if (kept && (kept.name !== setting.name || kept.dimensions !== setting.dimensions)) Vectors.drop();
  Vectors.create(setting.dimensions);
  Documents.put({ kind: KIND, key: STAMP, value: { name: setting.name, dimensions: setting.dimensions } });
  return Embedder.load(setting, (fetched) => {
    state = { phase: "model", ...fetched };
  });
};

const read = async (run: Embed): Promise<void> => {
  for (let batch = SearchStore.unread(BATCH); batch.length; batch = SearchStore.unread(BATCH)) {
    const vectors = await run(batch.map((one) => one.text));
    Vectors.put(batch.flatMap((one, i) => (vectors[i] ? [{ row: one.row, vector: vectors[i] }] : [])));
    if (state.phase !== "ready") state = { phase: "reading", done: Vectors.size(), total: SearchStore.size() };
  }
};

const fill = async (): Promise<void> => {
  embed ??= await prepare(modelOf());
  if (state.phase === "model") state = { phase: "reading", done: Vectors.size(), total: SearchStore.size() };
  do {
    isAgain = false;
    await read(embed);
  } while (isAgain);
  state = { phase: "ready" };
};

const pump = (): void => {
  if (filling) {
    isAgain = true;
    return;
  }
  filling = fill()
    .catch((error: unknown) => {
      console.error("[search] the meaning index stopped", error);
      state = { phase: "failed" };
    })
    .finally(() => {
      filling = undefined;
    });
};

const syncSlug = (slug: string): number => {
  const { decisions, dms, posts } = existsSync(join(Sidecar.artifacts(), `${slug}.md`))
    ? SearchSource.of(slug)
    : { decisions: [], dms: [], posts: [] };
  return (
    SearchStore.reconcile({ kind: "decision", slug }, decisions) +
    SearchStore.reconcile({ kind: "post", slug }, posts) +
    SearchStore.reconcileDms(slug, dms)
  );
};

const syncAgents = (): number => SearchStore.reconcile({ kind: "agent" }, SearchSource.agents());

const syncWorkstreams = (): number => SearchStore.reconcile({ kind: "channel" }, SearchSource.workstreams());

const syncAll = (): void => {
  for (const slug of SearchSource.slugs()) syncSlug(slug);
  syncAgents();
  syncWorkstreams();
};

const follow = (): void => {
  const slugs = new Set<string>();
  let isStreams = false;
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  let agentsTimer: ReturnType<typeof setTimeout> | undefined;

  const flush = (): void => {
    flushTimer = undefined;
    for (const slug of slugs) syncSlug(slug);
    slugs.clear();
    if (isStreams) syncWorkstreams();
    isStreams = false;
    pump();
  };

  const syncAgentsLater = (): void => {
    agentsTimer ??= setTimeout(() => {
      agentsTimer = undefined;
      if (syncAgents()) pump();
    }, AGENTS_MS);
  };

  Events.follow(FOLLOWED, (landed) => {
    for (const one of landed) {
      if (one.topic === "channel.changed" || one.topic === "task.changed" || one.topic === "task.decided") {
        slugs.add(one.data.slug);
        isStreams ||= one.topic === "task.changed";
      } else syncAgentsLater();
    }
    if (slugs.size) flushTimer ??= setTimeout(flush, FLUSH_MS);
  });
};

const start = (): void => {
  if (isStarted) return;
  isStarted = true;
  follow();
  setImmediate(() => void boot());
};

const loadVectors = async (): Promise<boolean> => {
  await Vectors.load();
  return true;
};

const boot = async (): Promise<void> => {
  const isLoaded = await loadVectors().catch((error: unknown) => {
    console.error("[search] sqlite-vec did not load", error);
    return false;
  });
  if (isLoaded && Documents.get({ kind: KIND, key: SHAPE_KEY, schema: z.number() }) !== SHAPE) {
    SearchStore.clear();
    Vectors.drop();
    Documents.put({ kind: KIND, key: SHAPE_KEY, value: SHAPE });
  }
  syncAll();
  pump();
};

const query = async ({ q, mode = "both" }: SearchAsk): Promise<SearchAnswer> => {
  const began = performance.now();
  const terms = SearchTerms.parse(q);
  const setting = modelOf();
  const isMeaning = mode !== "words" && state.phase === "ready" && !!embed && terms.text.length >= MIN_MEANING_CHARS;
  const [vector] = isMeaning && embed ? await embed([`${setting.queryPrefix ?? ""}${terms.text}`]) : [];
  const among = vector ? SearchWords.among(terms.narrowed) : undefined;
  const near = vector ? Vectors.nearest({ vector, k: NEIGHBOURS, ...filled({ among }) }) : [];
  const marked = mode === "meaning" ? [] : SearchWords.find(terms);
  const groups = groupsOf({ marked, near, floor: setting.floor });
  const nearest = vector ? Vectors.nearest({ vector, k: CLOSEST, among: SearchWords.decisions(terms.narrowed) }) : [];
  const closest = closestOf({ near: nearest, found: groups.decisions });
  return { ...groups, closest, state, ms: performance.now() - began };
};

const rebuild = async (): Promise<void> => {
  await filling;
  SearchStore.clear();
  if (embed) {
    Vectors.drop();
    Vectors.create(modelOf().dimensions);
  }
  state = { phase: "model", loaded: 0, total: 0 };
  syncAll();
  pump();
  await filling;
};

const retry = (): void => {
  embed = undefined;
  state = { phase: "model", loaded: 0, total: 0 };
  pump();
};

export const Search = { query, rebuild, retry, start };
