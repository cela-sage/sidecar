import { type ChildProcess, spawn } from "node:child_process";
import { homedir } from "node:os";
import { setImmediate as breathe } from "node:timers/promises";
import { orderBy } from "es-toolkit";
import type {
  ResumableHit,
  ResumableList,
  ResumablePresence,
  ResumableRow,
  ResumeScope,
} from "../../../../shared/types/conversation/resumable.ts";
import { oneLine } from "../../../../shared/utils/text.ts";
import { ProjectFolders } from "../../../../shared/utils/project/folders.ts";
import { SignedRelay } from "../../../../shared/utils/conversation/relay.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Projects } from "../../project/index.ts";
import { cwdOf } from "../../file/tree.ts";
import { liveSessions, realName } from "../list/index.ts";
import { Moves } from "../list/move.ts";
import { cwdFromSlug } from "../list/slug.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { isTurn, readRecords, saidBy, allTranscripts, type TranscriptRef } from "../list/transcripts.ts";
import { Seating } from "../../team/seating.ts";
import { isObject } from "../../../../lib/text.ts";

export interface ResumableQuery {
  key: string;
  scope: ResumeScope;
  query?: string;
  from?: number;
}

export interface ResumableSearch extends ResumableQuery {
  onRow: (row: ResumableRow) => void;
  onDone: (found: number) => void;
}

interface Read {
  key: string;
  id: string;
  path: string;
  at: number;
  size: number;
  title: string;
  branch?: string;
  folder: string;
  prompts: string[];
}

interface Match {
  hit?: ResumableHit;
}

const HEAD_BYTES = 8 * 1024;
const TAIL_BYTES = 64 * 1024;
const TAIL_GROWS = 4;
const PAGE = 50;
const PROMPTS_KEPT = 12;
const PROMPT_CHARS = 400;
const TITLE_CHARS = 200;
const AROUND = 60;
const BREATHE_EVERY = 64;
const FILES_PER_GREP = 64;
const JSONL_END = ".jsonl:";

const reads = new Map<string, { size: number; mtimeMs: number; read?: Read }>();

const text = (value: unknown): string | undefined => {
  const said = typeof value === "string" ? oneLine(value) : "";
  return said || undefined;
};
const untitled = (said: unknown, signed = typeof said === "string" && SignedRelay.parse(said)): string | undefined =>
  text(signed ? `${`${signed.by}: `.replace(/ ?[0-9a-f]{8}: $/, ": ").replace(/^: /, "")}${signed.words}` : said);

const isHeadless = (records: Record<string, unknown>[]): boolean =>
  records.some((one) => String(one.entrypoint).startsWith("sdk-"));

// A row holding a whole request can outgrow the tail, and in a short conversation it sits after the only turn.
const recordsOf = (path: string, size: number): Record<string, unknown>[] => {
  const head = readRecords({ path, from: "head", bytes: HEAD_BYTES });
  for (let bytes = TAIL_BYTES; ; bytes *= TAIL_GROWS) {
    const records = [...head, ...readRecords({ path, from: "tail", bytes })];
    if (bytes >= size || isHeadless(records) || records.some(isTurn)) return records;
  }
};

const pluginOf = ({ origin }: Record<string, unknown>): unknown =>
  isObject(origin) && "plugin" in origin ? origin.plugin : undefined;

// The page's words reach Claude Code as a peer's, which it stores as meta, and they are still what he asked.
const isPrompt = (one: Record<string, unknown>): boolean =>
  one.type === "user" && (isTurn(one) || pluginOf(one) === OwnPage.ORIGIN);

const readOf = ({ key, id, slug, path, mtimeMs, size }: TranscriptRef): Read | undefined => {
  const records = recordsOf(path, size);
  if (isHeadless(records) || !records.some(isTurn)) return undefined;
  let custom: string | undefined;
  let agent: string | undefined;
  let ai: string | undefined;
  let last: string | undefined;
  let branch: string | undefined;
  let folder: string | undefined;
  const prompts = new Set<string>();
  for (const one of records) {
    custom = text(one.customTitle) ?? custom;
    agent = text(one.agentName) ?? agent;
    ai = text(one.aiTitle) ?? ai;
    last = untitled(one.lastPrompt) ?? last;
    if (one.isSidechain === true) continue;
    branch = text(one.gitBranch) ?? branch;
    folder ??= text(one.cwd);
    if (isPrompt(one)) prompts.add(saidBy(one).slice(0, PROMPT_CHARS));
  }
  const kept = [...prompts].filter((one) => !one.startsWith("<")).slice(-PROMPTS_KEPT);
  const named = [custom, agent, ai].map((candidate) => realName({ candidate, key, id })).find(Boolean);
  return {
    key,
    id,
    path,
    at: mtimeMs,
    size,
    title: named ?? (last ?? untitled(kept.at(-1)) ?? key).slice(0, TITLE_CHARS),
    ...filled({ branch }),
    folder: folder ?? cwdFromSlug(slug),
    prompts: kept,
  };
};

const cachedRead = (ref: TranscriptRef): Read | undefined => {
  const hit = reads.get(ref.path);
  if (hit?.size === ref.size && hit.mtimeMs === ref.mtimeMs) return hit.read;
  const read = readOf(ref);
  reads.set(ref.path, { size: ref.size, mtimeMs: ref.mtimeMs, read });
  return read;
};

// A conversation that moved on hands its key to where it went, so its old row would open the wrong one.
const allReads = async (): Promise<Read[]> => {
  const left = Moves.left();
  const refs = [...allTranscripts().values()].filter((ref) => !left.has(ref.key));
  const out: Read[] = [];
  for (const [at, ref] of orderBy(refs, ["mtimeMs"], ["desc"]).entries()) {
    if (at % BREATHE_EVERY === 0) await breathe();
    const read = cachedRead(ref);
    if (read) out.push(read);
  }
  return out;
};

// A conversation's root is its seat's project, or the project whose folder holds it.
const rootsOf = (): ((read: Pick<Read, "key" | "folder">) => string) => {
  const projects = Projects.list();
  const seats = Seating.all();
  return ({ key, folder }) => {
    const seated = projects.find((one) => one.key === seats.get(key)?.project);
    if (seated) return seated.folder;
    return ProjectFolders.holding(projects, folder)?.folder ?? folder;
  };
};

const inScope = (all: Read[], { key, scope }: Pick<ResumableQuery, "key" | "scope">): Read[] => {
  const here = all.find((one) => one.key === key) ?? { key, folder: cwdOf(key) ?? "" };
  if (scope === "all" || !here.folder) return all;
  const rootOf = rootsOf();
  const root = rootOf(here);
  return all.filter((one) => rootOf(one) === root || ProjectFolders.isWithin(one.folder, here.folder));
};

const cut = (said: string, { at, length }: { at: number; length: number }): ResumableHit => {
  const from = Math.max(0, at - AROUND);
  const to = Math.min(said.length, at + length + AROUND);
  return {
    before: `${from ? "…" : ""}${said.slice(from, at)}`,
    word: said.slice(at, at + length),
    after: `${said.slice(at + length, to)}${to < said.length ? "…" : ""}`,
  };
};

const matchOf = (read: Read, needle: string): Match | undefined => {
  if (`${read.title} ${read.branch ?? ""} ${read.folder}`.toLowerCase().includes(needle)) return {};
  for (const prompt of [...read.prompts].reverse()) {
    const line = prompt.replace(/\s+/g, " ");
    const at = line.toLowerCase().indexOf(needle);
    if (at >= 0) return { hit: cut(line, { at, length: needle.length }) };
  }
  return undefined;
};

const presenceOf = (key: string): ((row: string) => ResumablePresence) => {
  const online = new Set(
    liveSessions({ scope: "live" })
      .filter((one) => one.presence === "online")
      .map((one) => one.key),
  );
  return (row) => {
    if (row === key) return "here";
    return online.has(row) ? "online" : "asleep";
  };
};

const rowOf = (
  { key, title, at, branch, size, folder }: Read,
  { presence, hit }: { presence: ResumablePresence; hit?: ResumableHit },
): ResumableRow => ({
  key,
  title,
  at,
  ...filled({ branch }),
  size,
  folder: folder.replace(homedir(), "~"),
  presence,
  ...filled({ hit }),
});

const list = async ({ key, scope, query = "", from = 0 }: ResumableQuery): Promise<ResumableList> => {
  const all = await allReads();
  const here = inScope(all, { key, scope });
  const needle = query.trim().toLowerCase();
  const found = needle
    ? here.flatMap((read) => {
        const match = matchOf(read, needle);
        return match ? [{ read, hit: match.hit }] : [];
      })
    : here.map((read) => ({ read, hit: undefined }));
  const presence = presenceOf(key);
  return {
    rows: found.slice(from, from + PAGE).map(({ read, hit }) => rowOf(read, { presence: presence(read.key), hit })),
    total: found.length,
    counts: { project: inScope(all, { key, scope: "project" }).length, all: all.length },
  };
};

const exact = async (key: string, words: string): Promise<ResumableRow | undefined> => {
  const wanted = words.trim().toLowerCase();
  const read = (await allReads()).find((one) => one.id === wanted || one.title.toLowerCase() === wanted);
  return read && rowOf(read, { presence: presenceOf(key)(read.key) });
};

const unescaped = (said: string): string => said.replace(/\\[nrt]/g, " ").replace(/\\(["\\/])/g, "$1");

// grep reads the JSON as written, so the word is looked for as JSON writes it and what is around it is unescaped after.
const hitIn = (line: string, raw: string): ResumableHit => {
  const at = line.toLowerCase().indexOf(raw.toLowerCase());
  const isQuote = (index: number): boolean => line[index] === '"' && line[index - 1] !== "\\";
  let from = at;
  while (from > 0 && at - from < AROUND * 2 && !isQuote(from - 1)) from -= 1;
  let to = at + raw.length;
  while (to < line.length && to - at < AROUND * 2 && !isQuote(to)) to += 1;
  const before = unescaped(line.slice(from, at));
  const word = unescaped(line.slice(at, at + raw.length));
  return cut(`${before}${word}${unescaped(line.slice(at + raw.length, to))}`, {
    at: before.length,
    length: word.length,
  });
};

const search = ({ key, scope, query = "", onRow, onDone }: ResumableSearch): (() => void) => {
  const raw = JSON.stringify(query.trim()).slice(1, -1);
  let child: ChildProcess | undefined;
  let isStopped = false;
  let found = 0;

  const grep = (batch: Read[], presence: (row: string) => ResumablePresence): Promise<void> =>
    new Promise((done) => {
      const byPath = new Map(batch.map((one) => [one.path, one]));
      child = spawn("grep", ["-a", "-i", "-F", "-m", "1", "-H", "--", raw, ...byPath.keys()], {
        stdio: ["ignore", "pipe", "ignore"],
      });
      let rest = "";
      child.stdout?.setEncoding("utf8").on("data", (piece: string) => {
        rest += piece;
        for (let end = rest.indexOf("\n"); end >= 0; end = rest.indexOf("\n")) {
          const line = rest.slice(0, end);
          rest = rest.slice(end + 1);
          const pathEnd = line.indexOf(JSONL_END) + JSONL_END.length - 1;
          const read = byPath.get(line.slice(0, pathEnd));
          if (!read) continue;
          found += 1;
          onRow(rowOf(read, { presence: presence(read.key), hit: hitIn(line.slice(pathEnd + 1), raw) }));
        }
      });
      child.on("error", () => done());
      child.on("close", () => done());
    });

  void (async (): Promise<void> => {
    const here = inScope(await allReads(), { key, scope });
    const presence = presenceOf(key);
    for (let at = 0; at < here.length && !isStopped; at += FILES_PER_GREP) {
      await grep(here.slice(at, at + FILES_PER_GREP), presence);
    }
    if (!isStopped) onDone(found);
  })();

  return () => {
    isStopped = true;
    child?.kill();
  };
};

export const Resumable = { exact, list, search };
