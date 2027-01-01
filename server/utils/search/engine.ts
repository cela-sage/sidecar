import { existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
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

// Read before a person finished typing, so a backlog this small waits for a search.
const FEW = 50;
const CATCH_UP_MS = 300;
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
let isPrepared = false;
let isStarted = false;

const prepare = async ({ dimensions, name }: Model): Promise<void> => {
  await Vectors.load();
  const isOldShape = Documents.get({ kind: KIND, key: SHAPE_KEY, schema: z.number() }) !== SHAPE;
  if (isOldShape) SearchStore.clear();
  const kept = Documents.get({ kind: KIND, key: STAMP, schema: Stamp });
  if (isOldShape || (kept && (kept.name !== name || kept.dimensions !== dimensions))) Vectors.drop();
  Vectors.create(dimensions);
  Documents.put({ kind: KIND, key: STAMP, value: { name, dimensions } });
  Documents.put({ kind: KIND, key: SHAPE_KEY, value: SHAPE });
  isPrepared = true;
};

const fail = (error: unknown): void => {
  console.error("[search] the meaning index stopped", error);
  state = { phase: "failed" };
};

const left = (): number => SearchStore.size() - Vectors.size();

const readerOf = (): Embed => {
  if (embed) return embed;
  const isFetched = Embedder.isFetched(modelOf());
  embed = Embedder.open(modelOf(), (fetched) => {
    if (!isFetched) state = { phase: "model", ...fetched };
  });
  return embed;
};

// One at a time, because the model takes memory for all it reads at once and a search waits only for the text it is on.
const fill = async (): Promise<void> => {
  const read = readerOf();
  await read("");
  for (let [next] = SearchStore.unread(1); next; [next] = SearchStore.unread(1)) {
    state =
      left() > FEW ? { phase: "reading", done: Vectors.size(), total: SearchStore.size() } : { phase: "catching-up" };
    Vectors.put([{ row: next.row, vector: await read(next.text) }]);
  }
  state = { phase: "ready" };
};

const pump = (): void => {
  if (!isPrepared) return;
  filling ??= fill()
    .catch(fail)
    .finally(() => {
      filling = undefined;
    });
};

// A few new posts wait for the next search, which reads them, and the model stays off until then.
const pumpMany = (): void => {
  if (isPrepared && (left() > FEW || state.phase === "failed" || !Embedder.isFetched(modelOf()))) pump();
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
    pumpMany();
  };

  const syncAgentsLater = (): void => {
    agentsTimer ??= setTimeout(() => {
      agentsTimer = undefined;
      if (syncAgents()) pumpMany();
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

const boot = async (): Promise<void> => {
  await prepare(modelOf()).catch(fail);
  syncAll();
  if (isPrepared && Embedder.isFetched(modelOf())) state = { phase: "ready" };
  pumpMany();
};

/** The vector of a search, or none while the model is being fetched or can't run, when words answer alone. */
const vectorOf = async (text: string): Promise<Float32Array | undefined> => {
  if (!isPrepared || state.phase === "failed") return undefined;
  pump();
  if (state.phase === "model" || text.length < MIN_MEANING_CHARS) return undefined;
  const vector = await readerOf()(`${modelOf().queryPrefix ?? ""}${text}`).catch(fail);
  await Promise.race([filling, wait(CATCH_UP_MS)]);
  return vector ?? undefined;
};

const query = async ({ q, mode = "both" }: SearchAsk): Promise<SearchAnswer> => {
  const began = performance.now();
  const terms = SearchTerms.parse(q);
  const { floor } = modelOf();
  const vector = mode === "words" ? undefined : await vectorOf(terms.text);
  const among = vector ? SearchWords.among(terms.narrowed) : undefined;
  const near = vector ? Vectors.nearest({ vector, k: NEIGHBOURS, ...filled({ among }) }) : [];
  const marked = mode === "meaning" ? [] : SearchWords.find(terms);
  const groups = groupsOf({ marked, near, floor });
  const nearest = vector ? Vectors.nearest({ vector, k: CLOSEST, among: SearchWords.decisions(terms.narrowed) }) : [];
  const closest = closestOf({ near: nearest, found: groups.decisions });
  return { ...groups, closest, state, ms: performance.now() - began };
};

const rebuild = async (): Promise<void> => {
  await filling;
  SearchStore.clear();
  if (isPrepared) {
    Vectors.drop();
    Vectors.create(modelOf().dimensions);
  }
  syncAll();
  pump();
  await filling;
};

const retry = async (): Promise<void> => {
  embed = undefined;
  state = { phase: "model", loaded: 0, total: 0 };
  await prepare(modelOf()).catch(fail);
  pump();
};

export const Search = { query, rebuild, retry, start };
