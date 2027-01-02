import z, { type ZodType } from "zod";
import { DockKind, type DockTab } from "../../shared/types/dock.ts";
import { RunStatus } from "../../shared/types/run.ts";
import type {
  ChannelSummary,
  DismissalChanged,
  FolderChanged,
  Topic,
  Topics,
  Unseen,
} from "../../shared/types/events.ts";
import { Presence, SessionAgentState } from "../../shared/types/conversation/status.ts";
import { AskKind, TaskState, Who } from "../../shared/types/workstream/state.ts";
import { WindowSettings } from "../../shared/types/settings.ts";
import { PullState } from "../../shared/types/pull.ts";
import { Questions } from "../../shared/utils/question.ts";
import { filled } from "../../shared/utils/filled.ts";
import { isObject } from "../../lib/text.ts";
import { ClaudeShapes } from "./claude.ts";

type Fields = Record<string, unknown>;

const SummaryShape: ZodType<ChannelSummary> = z.object({
  raised: z.number().int(),
  latest: z.object({ at: z.string(), by: z.string() }).optional(),
  forUser: z.object({ at: z.string(), by: z.string() }).optional(),
  said: z.object({ at: z.string(), by: z.string(), text: z.string() }).optional(),
  raiser: z.string().optional(),
});

const FolderShape: ZodType<FolderChanged> = z.object({
  key: z.string().min(1),
  dirs: z.array(z.string()).optional(),
});

const QuietShape = z.object({ key: z.string(), since: z.number() });
const UnseenShape: ZodType<Unseen> = z.object({ endedAt: z.number(), firstAt: z.number().optional() });

const DismissalShape: ZodType<DismissalChanged> = z.object({
  kind: z.enum(["agent", "domain", "project", "team"]),
  target: z.string().min(1),
  name: z.string(),
  goes: z.array(z.string()),
  teams: z.array(z.string()),
  state: z.enum(["started", "stopped", "done"]),
  why: z.string().optional(),
});

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const keysOf = ({ keys }: Fields): { keys: string[] } => ({
  keys: Array.isArray(keys) ? keys.map(text).filter(Boolean) : [],
});
const keyOf = (data: Fields): { key: string } | undefined => {
  const key = text(data.key);
  return key ? { key } : undefined;
};
const slugOf = (data: Fields): { slug: string } | undefined => {
  const slug = text(data.slug);
  return slug ? { slug } : undefined;
};
const idOf = (data: Fields): { id: string } | undefined => {
  const id = text(data.id);
  return id ? { id } : undefined;
};
const placeOf = (data: Fields): { key: string; id: string } | undefined => {
  const [key, id] = [text(data.key), text(data.id)];
  return key && id ? { key, id } : undefined;
};
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.find((one) => one === value);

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
  "ticket.tasks": slugOf,
  "ticket.still": slugOf,
  "dock.changed": (data) => {
    if (!Array.isArray(data.tabs)) return undefined;
    const tabs = data.tabs.flatMap((raw: unknown): DockTab[] => {
      const one = isObject(raw) ? raw : {};
      const [id, project, title, key, config] = [one.id, one.project, one.title, one.key, one.config].map(text);
      const kind = oneOf(DockKind, one.kind);
      const status = oneOf(RunStatus, one.status);
      const number = typeof one.number === "number" ? one.number : undefined;
      if (!id || !project || !kind) return [];
      return [
        {
          id,
          project,
          kind,
          title: title ?? "",
          ...filled({ key, config, number, status }),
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
  "trust.changed": () => ({}),
  "dismissal.changed": (data) => DismissalShape.safeParse(data).data,
  "project.asked": (data) => filled({ project: text(data.project) }),
  "settings.changed": (data) => WindowSettings.safeParse(data).data,
  "catalogue.changed": () => ({}),
  "session.changed": keysOf,
  "background.changed": keysOf,
  "rule.changed": (data) => {
    const [project, domain, team] = [text(data.project), text(data.domain), text(data.team)];
    return project ? { project, ...filled({ domain, team }) } : undefined;
  },
  "proposal.changed": idOf,
  "helper.changed": idOf,
  "git.changed": keyOf,
  "transcript.changed": keyOf,
  "folder.changed": (data) => FolderShape.safeParse(data).data,
  "shell.changed": placeOf,
  "output.changed": placeOf,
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
  "conversation.quiet": (data) => QuietShape.safeParse(data).data,
  "conversation.unseen": (data) => {
    const key = text(data.key);
    const unseen = UnseenShape.safeParse(data.unseen).data;
    return key ? { key, ...filled({ unseen }) } : undefined;
  },
  "agent.changed": (data) => {
    const [key, id] = [text(data.key), text(data.id)];
    const state = oneOf(SessionAgentState, data.state);
    return key && id && state ? { key, id, state } : undefined;
  },
  "question.changed": (data) => {
    const [key, ref] = [text(data.key), text(data.ref)];
    const questions = Questions.of(data.questions);
    return key && ref ? { key, ref, ...filled({ questions }) } : undefined;
  },
  "login.changed": (data) => {
    const since = typeof data.since === "number" && Number.isFinite(data.since) ? data.since : undefined;
    return { ...keysOf(data), ...filled({ since }) };
  },
  "message.landed": (data) => {
    const [key, said] = [text(data.key), text(data.text)];
    return key && said
      ? { key, text: said, ...(data.via === "channel" ? { via: "channel" as const } : {}) }
      : undefined;
  },
  "commands.changed": (data) => {
    const key = text(data.key);
    return key ? { key } : {};
  },
  "usage.changed": keyOf,
  "plan.due": () => ({}),
  "relay.sent": (data) => {
    const [from, to, said, slug] = [text(data.from), text(data.to), text(data.text), text(data.slug)];
    return from && to && said ? { from, to, text: said, ...filled({ slug }) } : undefined;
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
  "offline.changed": () => ({}),
  "notices.changed": () => ({}),
  "press.changed": keyOf,
  "pull.changed": (data) => {
    const of = text(data.of);
    const state = oneOf(PullState, data.state);
    return of && state ? { of, state } : undefined;
  },
  "github.changed": (data) => {
    const of = text(data.of);
    return of ? { of } : undefined;
  },
  "wait.changed": keyOf,
  "routine.changed": idOf,
  "look.changed": (data) => {
    const project = text(data.project);
    return project ? { project } : undefined;
  },
  "reaction.changed": keyOf,
  "memory.changed": keysOf,
  "blocked.changed": () => ({}),
  "account.changed": (data) => {
    if (data.kind === "signed-in" || data.kind === "signed-out") return { kind: data.kind };
    if (data.kind !== "failed" || !text(data.reason)) return undefined;
    return { kind: "failed", reason: text(data.reason), isAsked: data.isAsked === true };
  },
  "claude.changed": (data) => ClaudeShapes.state.safeParse(data).data,
  "claude.updated": (data) => {
    const words = text(data.words);
    return typeof data.isOk === "boolean" && words
      ? { isAsked: data.isAsked === true, isOk: data.isOk, words }
      : undefined;
  },
  "setup.changed": (data) => ClaudeShapes.setup.safeParse(data).data,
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
  "session.removed": keyOf,
};

export const isTopic = (name: string): name is Topic => {
  return Object.hasOwn(PARSE, name);
};

export const parse = <T extends Topic>(topic: T, data: unknown): Topics[T] | undefined => {
  return isObject(data) ? PARSE[topic](data) : undefined;
};
