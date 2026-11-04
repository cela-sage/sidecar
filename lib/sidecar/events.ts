import { appendFileSync, closeSync, mkdirSync, openSync, readSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { DockKind, type DockTab } from "../../shared/types/dock.ts";
import { RunStatus } from "../../shared/types/runs.ts";
import type { SidecarEvent, Topic, Topics } from "../../shared/types/events.ts";
import { Presence, SessionAgentState } from "../../shared/types/session.ts";
import { AskKind, Role, TaskState, type Who } from "../../shared/types/task.ts";
import { Questions } from "../../shared/utils/question.ts";
import { Sidecar } from "./paths.ts";

type Fields = Record<string, unknown>;

export interface Publish<T extends Topic> {
  topic: T;
  data: Topics[T];
  // The conversation the event belongs to, as its 8-hex key; defaults to the Claude Code session running this.
  key?: string;
}

export interface Slice {
  events: SidecarEvent[];
  offset: number;
}

const NEWLINE = 0x0a;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined => list.find((one) => one === value);
const WHO: readonly Who[] = [...Role, "YOU"];

// The registry: a topic is publishable and readable only once it has a parser here.
const PARSE: { [T in Topic]: (data: Fields) => Topics[T] | undefined } = {
  "artifact.created": (data) => {
    const slug = text(data.slug);
    const path = text(data.path);
    return slug && path ? { slug, path, title: text(data.title) || slug } : undefined;
  },
  "task.changed": (data) => {
    const slug = text(data.slug);
    const state = oneOf(TaskState, data.state);
    return slug && state ? { slug, state } : undefined;
  },
  "task.escalated": (data) => {
    const [slug, thread, question] = [text(data.slug), text(data.thread), text(data.question)];
    const kind = oneOf(AskKind, data.kind);
    return slug && thread && question && kind ? { slug, title: text(data.title) || slug, thread, kind, question } : undefined;
  },
  "task.decided": (data) => {
    const [slug, thread, said] = [text(data.slug), text(data.thread), text(data.text)];
    const who = oneOf(WHO, data.who);
    return slug && thread && said && who ? { slug, thread, text: said, who } : undefined;
  },
  "terminal.changed": (data) => {
    if (typeof data.following !== "boolean") return undefined;
    const held = typeof data.held === "object" && data.held ? (data.held as Fields) : {};
    const [key, name] = [text(held.key), text(held.name)];
    return { following: data.following, ...(key ? { held: { key, ...(name ? { name } : {}) } } : {}) };
  },
  "dock.changed": (data) => {
    if (!Array.isArray(data.tabs)) return undefined;
    const tabs = data.tabs.flatMap((raw: unknown): DockTab[] => {
      const one = typeof raw === "object" && raw ? (raw as Fields) : {};
      const [id, project, title, key, config, window] = [one.id, one.project, one.title, one.key, one.config, one.window].map(text);
      const kind = oneOf(DockKind, one.kind);
      const status = oneOf(RunStatus, one.status);
      if (!id || !project || !kind) return [];
      return [
        {
          id,
          project,
          kind,
          title: title ?? "",
          ...(key ? { key } : {}),
          ...(window ? { window } : {}),
          ...(config ? { config } : {}),
          ...(status ? { status } : {}),
        },
      ];
    });
    return { tabs };
  },
  "runs.changed": (data) => {
    const project = text(data.project);
    return project ? { project } : undefined;
  },
  "shell.changed": (data) => {
    const [key, id] = [text(data.key), text(data.id)];
    return key && id ? { key, id } : undefined;
  },
  "conversation.changed": (data) => {
    const key = text(data.key);
    const { doing, asking, compacting } = data;
    const presence = oneOf(Presence, data.presence);
    return key && presence && typeof doing === "boolean" && typeof asking === "boolean"
      ? { key, doing, asking, ...(compacting === true ? { compacting } : {}), presence }
      : undefined;
  },
  "conversation.unseen": (data) => {
    const key = text(data.key);
    const { endedAt } = data;
    if (!key) return undefined;
    return typeof endedAt === "number" && Number.isFinite(endedAt) ? { key, endedAt } : { key };
  },
  "conversation.folded": (data) => {
    const key = text(data.key);
    const ids = Array.isArray(data.ids) ? data.ids.map(text).filter(Boolean) : [];
    return key ? { key, ids } : undefined;
  },
  "agent.changed": (data) => {
    const [key, id] = [text(data.key), text(data.id)];
    const state = oneOf(SessionAgentState, data.state);
    return key && id && state ? { key, id, state } : undefined;
  },
  "question.changed": (data) => {
    const [key, ref] = [text(data.key), text(data.ref)];
    const questions = Questions.of(data.questions);
    return key && ref ? { key, ref, ...(questions ? { questions } : {}) } : undefined;
  },
  "login.changed": (data) => {
    const keys = Array.isArray(data.keys) ? data.keys.map(text).filter(Boolean) : [];
    const since = typeof data.since === "number" && Number.isFinite(data.since) ? data.since : undefined;
    return { keys, ...(since ? { since } : {}) };
  },
  "message.landed": (data) => {
    const [key, said] = [text(data.key), text(data.text)];
    return key && said ? { key, text: said, ...(data.via === "channel" ? { via: "channel" as const } : {}) } : undefined;
  },
  "commands.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : undefined;
  },
  "usage.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : undefined;
  },
  "relay.sent": (data) => {
    const [from, to, said, slug] = [text(data.from), text(data.to), text(data.text), text(data.slug)];
    return from && to && said ? { from, to, text: said, ...(slug ? { slug } : {}) } : undefined;
  },
  "channel.changed": (data) => {
    const slug = text(data.slug);
    const { raised } = data;
    return slug && typeof raised === "number" && Number.isInteger(raised) ? { slug, raised } : undefined;
  },
  "channel.raised": (data) => {
    const [slug, post, from, said] = [text(data.slug), text(data.post), text(data.from), text(data.text)];
    return slug && post && from && said ? { slug, title: text(data.title) || slug, post, from, text: said } : undefined;
  },
  "notices.changed": () => ({}),
  "blocked.changed": () => ({}),
  "account.changed": (data) => {
    if (data.kind === "signed-in" || data.kind === "signed-out") return { kind: data.kind };
    return data.kind === "failed" && text(data.reason) ? { kind: "failed", reason: text(data.reason) } : undefined;
  },
  "session.spawned": (data) => {
    const [key, by] = [text(data.key), text(data.by)];
    return /^[0-9a-f]{8}$/.test(key) && by ? { key, by } : undefined;
  },
  "session.moved": (data) => {
    const [from, to] = [text(data.from), text(data.to)];
    return /^[0-9a-f]{8}$/.test(from) && /^[0-9a-f]{8}$/.test(to) ? { from, to } : undefined;
  },
};

export const TOPICS = Object.keys(PARSE) as Topic[];

export function logFile(): string {
  return join(Sidecar.home(), "events.jsonl");
}

export function isTopic(name: string): name is Topic {
  return Object.hasOwn(PARSE, name);
}

function parse<T extends Topic>(topic: T, data: unknown): Topics[T] | undefined {
  return typeof data === "object" && data ? PARSE[topic](data as Fields) : undefined;
}

export function publish<T extends Topic>({
  topic,
  data,
  key = process.env.CLAUDE_CODE_SESSION_ID?.slice(0, 8),
}: Publish<T>): void {
  const clean = parse(topic, data);
  if (!clean) throw new Error(`not a valid ${topic} event: ${JSON.stringify(data)}`);
  mkdirSync(dirname(logFile()), { recursive: true });
  // One write per line under O_APPEND, so producers in separate processes never interleave.
  appendFileSync(logFile(), `${JSON.stringify({ topic, key, at: new Date().toISOString(), data: clean })}\n`);
}

export function end(): number {
  try {
    return statSync(logFile()).size;
  } catch {
    return 0;
  }
}

function eventFor<T extends Topic>(topic: T, raw: Fields, offset: number): SidecarEvent<T> | undefined {
  const data = parse(topic, raw.data);
  if (!data) return undefined;
  const key = text(raw.key);
  const event: { topic: T; key?: string; at: string; offset: number; data: Topics[T] } = {
    topic,
    ...(key && { key }),
    at: text(raw.at),
    offset,
    data,
  };
  return event;
}

function eventOf(line: string, offset: number): SidecarEvent | undefined {
  try {
    const raw = JSON.parse(line) as Fields;
    const topic = text(raw.topic);
    return isTopic(topic) ? eventFor(topic, raw, offset) : undefined;
  } catch {
    return undefined;
  }
}

// A last line with no newline yet is a write still landing, so it waits for the next read.
export function read(since = 0): Slice {
  const size = end();
  // Past the end means the log was cleared, so the consumer starts over from its beginning.
  const from = since > size ? 0 : since;
  if (from === size) return { events: [], offset: size };
  const buffer = Buffer.alloc(size - from);
  const fd = openSync(logFile(), "r");
  try {
    readSync(fd, buffer, 0, buffer.length, from);
  } finally {
    closeSync(fd);
  }
  const events: SidecarEvent[] = [];
  let start = 0;
  for (let nl = buffer.indexOf(NEWLINE); nl !== -1; nl = buffer.indexOf(NEWLINE, start)) {
    const event = eventOf(buffer.subarray(start, nl).toString("utf8"), from + nl + 1);
    if (event) events.push(event);
    start = nl + 1;
  }
  return { events, offset: from + start };
}
