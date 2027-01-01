import z from "zod";
import type { DeliveryRefusal } from "./conversation/status.ts";
import type { UpdateStepKind } from "./update.ts";
import type { Role } from "./workstream/state.ts";

export type LogSource = "app" | "mod" | "server" | "window";

const Name = z.string().regex(/^[A-Za-z][\w.-]{0,60}$/);

export const LogFrame = z.object({
  column: z.number().int().nonnegative(),
  file: z.string().regex(/^[\w-]+\.js$/),
  line: z.number().int().positive(),
});
export type LogFrame = z.infer<typeof LogFrame>;

const Ask = z.string().regex(/^[A-Z]+ \/api(\/[\w:.*-]+)+$/);
const Frames = z.array(LogFrame).max(40);
const Link = z.object({ kind: z.literal("connection"), what: z.literal("events"), did: z.enum(["down", "up"]) });

/** An error's own words stay out, since they can quote a message or a file. */
export const WindowFact = z.discriminatedUnion("kind", [
  Link,
  z.object({ kind: z.literal("error"), name: Name.optional(), frames: Frames }),
  z.object({
    kind: z.literal("refused"),
    ask: Ask.optional(),
    status: z.number().int().optional(),
    frames: Frames,
  }),
  z.object({ kind: z.literal("slow"), what: z.literal("window"), ms: z.number().nonnegative() }),
]);
export type WindowFact = z.infer<typeof WindowFact>;

export const WindowEntry = z.object({ at: z.iso.datetime(), fact: WindowFact });
export type WindowEntry = z.infer<typeof WindowEntry>;

export interface LogPlace {
  place?: string;
  trail?: string[];
}

export interface SetupFact {
  kind: "setup";
  claude?: string;
  commit?: string;
  electron?: string;
  isSignedIn?: boolean;
  macos?: string;
  node?: string;
  sidecar?: string;
}

export interface ErrorFact extends LogPlace {
  kind: "error" | "note";
  caught?: string;
  code?: string;
  key?: string;
  name?: string;
  says?: string;
}

export interface RefusedFact extends LogPlace {
  kind: "refused";
  ask?: string;
  by?: "cli" | "window";
  key?: string;
  says?: string;
  status?: number;
}

export interface FailedFact {
  kind: "failed";
  code?: string;
  exit?: number;
  key?: string;
  ms?: number;
  name?: string;
  signal?: string;
  what: string;
  why?: string;
}

export interface SlowFact {
  kind: "slow";
  key?: string;
  ms: number;
  name?: string;
  what: "command" | "request" | "server" | "window";
}

export type MessageDid = "answered" | "lost" | "read" | "sent";

export interface MessageFact {
  kind: "message";
  by?: "agent" | "sidecar" | "you";
  did: MessageDid;
  key: string;
  ms?: number;
  why?: DeliveryRefusal;
}

export type AgentDid =
  | "asking"
  | "compacting"
  | "crashed"
  | "ended"
  | "failed"
  | "home"
  | "idle"
  | "moved"
  | "slept"
  | "started"
  | "woke"
  | "working";

export interface AgentFact {
  kind: "agent";
  by?: "agent" | "you";
  context?: number;
  did: AgentDid;
  effort?: string;
  key?: string;
  model?: string;
  ms?: number;
  project?: string;
  role?: Role;
  state?: string;
  was?: string;
}

export interface ConnectionFact {
  kind: "connection";
  code?: number | string;
  did: "down" | "up";
  key?: string;
  what: "account" | "app" | "events" | "mac" | "mod" | "server" | "window";
}

export interface LeftoverFact {
  kind: "leftover";
  count?: number;
  folder?: string;
  key?: string;
  what: "conversation" | "script" | "worktree";
}

export interface UpdateFact {
  kind: "update";
  did: UpdateStepKind;
  version?: string;
}

export type LogFact =
  | AgentFact
  | ConnectionFact
  | ErrorFact
  | FailedFact
  | LeftoverFact
  | MessageFact
  | RefusedFact
  | SetupFact
  | SlowFact
  | UpdateFact;

export type LogEntry = LogFact & {
  at: string;
  from: LogSource;
  times?: number;
};
