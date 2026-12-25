import { EventEmitter } from "node:events";
import { and, desc, gt, inArray } from "drizzle-orm";
import z, { type ZodType } from "zod";
import type { ClaudeState } from "../../shared/types/claude.ts";
import { DockKind, type DockTab } from "../../shared/types/dock.ts";
import { RunStatus } from "../../shared/types/run.ts";
import type { ChannelSummary, SidecarEvent, Topic, Topics } from "../../shared/types/events.ts";
import { Presence, SessionAgentState } from "../../shared/types/conversation/status.ts";
import { AskKind, TaskState, Who } from "../../shared/types/workstream/state.ts";
import { Questions } from "../../shared/utils/question.ts";
import { Host } from "../../lib/claude.ts";
import { db } from "./index.ts";
import { events } from "./schema.ts";
import { isObject } from "../../lib/text.ts";

type Fields = Record<string, unknown>;

const ClaudeStateShape: ZodType<ClaudeState> = z.object({
  installed: z.object({ version: z.string(), installedAt: z.number().optional() }).optional(),
  latest: z.string().optional(),
  checkedAt: z.number().optional(),
  isUpdating: z.boolean(),
  output: z.array(z.string()),
  isNew: z.boolean(),
});

const SummaryShape: ZodType<ChannelSummary> = z.object({
  raised: z.number().int(),
  latest: z.object({ at: z.string(), by: z.string() }).optional(),
  said: z.object({ at: z.string(), by: z.string(), text: z.string() }).optional(),
  raiser: z.string().optional(),
});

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

const published = new EventEmitter<{ published: [] }>().setMaxListeners(0);

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.find((one) => one === value);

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
    return slug && thread && question && kind
      ? { slug, title: text(data.title) || slug, thread, kind, question }
      : undefined;
  },
  "task.decided": (data) => {
    const [slug, thread, said] = [text(data.slug), text(data.thread), text(data.text)];
    const who = oneOf(Who, data.who);
    return slug && thread && said && who ? { slug, thread, text: said, who } : undefined;
  },
  "ticket.chat": (data) => {
    const slug = text(data.slug);
    return slug && typeof data.live === "boolean" ? { slug, live: data.live } : undefined;
  },
  "terminal.changed": (data) => {
    if (typeof data.following !== "boolean") return undefined;
    const held = isObject(data.held) ? data.held : {};
    const [key, name] = [text(held.key), text(held.name)];
    return { following: data.following, ...(key ? { held: { key, ...(name ? { name } : {}) } } : {}) };
  },
  "dock.changed": (data) => {
    if (!Array.isArray(data.tabs)) return undefined;
    const tabs = data.tabs.flatMap((raw: unknown): DockTab[] => {
      const one = isObject(raw) ? raw : {};
      const [id, project, title, key, config, window] = [
        one.id,
        one.project,
        one.title,
        one.key,
        one.config,
        one.window,
      ].map(text);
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
  "projects.changed": () => ({}),
  "rule.changed": (data) => {
    const [project, domain, team] = [text(data.project), text(data.domain), text(data.team)];
    return project ? { project, ...(domain ? { domain } : {}), ...(team ? { team } : {}) } : undefined;
  },
  "proposal.changed": (data) => {
    const id = text(data.id);
    return id ? { id } : undefined;
  },
  "helper.changed": (data) => {
    const id = text(data.id);
    return id ? { id } : undefined;
  },
  "git.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : undefined;
  },
  "shell.changed": (data) => {
    const [key, id] = [text(data.key), text(data.id)];
    return key && id ? { key, id } : undefined;
  },
  "conversation.changed": (data) => {
    const key = text(data.key);
    const { doing, asking, compacting, acting } = data;
    const presence = oneOf(Presence, data.presence);
    return key && presence && typeof doing === "boolean" && typeof asking === "boolean"
      ? {
          key,
          doing,
          asking,
          ...(compacting === true ? { compacting } : {}),
          ...(acting === true ? { acting } : {}),
          presence,
        }
      : undefined;
  },
  "conversation.unseen": (data) => {
    const key = text(data.key);
    const { endedAt } = data;
    if (!key) return undefined;
    return typeof endedAt === "number" && Number.isFinite(endedAt) ? { key, endedAt } : { key };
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
    return key && said
      ? { key, text: said, ...(data.via === "channel" ? { via: "channel" as const } : {}) }
      : undefined;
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
  "board.changed": (data) => {
    const slug = text(data.slug);
    return slug ? { slug } : undefined;
  },
  "domain-board.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : undefined;
  },
  "channel.changed": (data) => {
    const slug = text(data.slug);
    const summary = SummaryShape.safeParse(data);
    return slug && summary.success ? { slug, ...summary.data } : undefined;
  },
  "channel.raised": (data) => {
    const [slug, post, from, said] = [text(data.slug), text(data.post), text(data.from), text(data.text)];
    return slug && post && from && said ? { slug, title: text(data.title) || slug, post, from, text: said } : undefined;
  },
  "notices.changed": () => ({}),
  "press.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : undefined;
  },
  "reaction.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : undefined;
  },
  "blocked.changed": () => ({}),
  "account.changed": (data) => {
    if (data.kind === "signed-in" || data.kind === "signed-out") return { kind: data.kind };
    return data.kind === "failed" && text(data.reason) ? { kind: "failed", reason: text(data.reason) } : undefined;
  },
  "claude.changed": (data) => ClaudeStateShape.safeParse(data).data,
  "claude.updated": (data) => {
    const words = text(data.words);
    return typeof data.isOk === "boolean" && words ? { isOk: data.isOk, words } : undefined;
  },
  "session.spawned": (data) => {
    const [key, by] = [text(data.key), text(data.by)];
    return /^[0-9a-f]{8}$/.test(key) && by ? { key, by } : undefined;
  },
  "conversation.rewound": (data) => {
    const key = text(data.key);
    return /^[0-9a-f]{8}$/.test(key) ? { key } : undefined;
  },
  "session.moved": (data) => {
    const [from, to] = [text(data.from), text(data.to)];
    return /^[0-9a-f]{8}$/.test(from) && /^[0-9a-f]{8}$/.test(to) ? { from, to } : undefined;
  },
};

export const isTopic = (name: string): name is Topic => {
  return Object.hasOwn(PARSE, name);
};

const parse = <T extends Topic>(topic: T, data: unknown): Topics[T] | undefined => {
  return isObject(data) ? PARSE[topic](data) : undefined;
};

export const publish = <T extends Topic>({ topic, data, key = Host.key() || undefined }: Publish<T>): void => {
  const clean = parse(topic, data);
  if (!clean) throw new Error(`not a valid ${topic} event: ${JSON.stringify(data)}`);
  db().insert(events).values({ topic, key, at: new Date().toISOString(), data: clean }).run();
  published.emit("published");
};

export const subscribe = (listener: () => void): (() => void) => {
  published.on("published", listener);
  return () => published.off("published", listener);
};

export const end = (): number => {
  const [last] = db().select({ id: events.id }).from(events).orderBy(desc(events.id)).limit(1).all();
  return last?.id ?? 0;
};

type Row = typeof events.$inferSelect;

const eventFor = <T extends Topic>(topic: T, row: Row): SidecarEvent<T> | undefined => {
  const data = parse(topic, row.data);
  if (!data) return undefined;
  const event: { topic: T; key?: string; at: string; offset: number; data: Topics[T] } = {
    topic,
    ...(row.key && { key: row.key }),
    at: row.at,
    offset: row.id,
    data,
  };
  return event;
};

const eventOf = (row: Row): SidecarEvent | undefined => (isTopic(row.topic) ? eventFor(row.topic, row) : undefined);

// An offset past the end is a byte offset from before the log was a table, so its reader is caught up.
export const read = (since = 0, topics?: readonly Topic[]): Slice => {
  const from = Math.min(since, end());
  const rows = db()
    .select()
    .from(events)
    .where(and(gt(events.id, from), topics ? inArray(events.topic, [...topics]) : undefined))
    .orderBy(events.id)
    .all();
  return { events: rows.flatMap((row) => eventOf(row) ?? []), offset: rows.at(-1)?.id ?? from };
};
