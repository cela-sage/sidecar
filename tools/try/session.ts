import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SidecarServer } from "../../lib/server/address.ts";
import { folderSlug } from "../../server/utils/conversation/list/paths.ts";
import type { SessionStatus } from "../../shared/types/conversation/status.ts";

export interface SessionStart {
  config: string;
  cwd: string;
  key: string;
  title?: string;
}

export interface Inbox {
  socket: string;
  token: string;
}

export interface Row {
  type: "user" | "assistant";
  text: string;
  /** Why no answer came, drawn as Claude Code's own error. */
  isFault?: boolean;
}

export interface TestSession {
  cwd: string;
  id: string;
  key: string;
  transcript: string;
  be: (status: SessionStatus) => void;
  listen: (inbox: Inbox) => void;
  say: (row: Row) => Promise<void>;
  stop: () => void;
  tell: (path: string, body: object) => Promise<void>;
}

const DAY_SECONDS = 86_400;

/** Keeps the files Claude Code writes for a session, with a sleeping process as the one that runs it. */
const start = ({ config, cwd, key, title }: SessionStart): TestSession => {
  const sleeper: ChildProcess = spawn("sleep", [String(DAY_SECONDS)], { stdio: "ignore" });
  const id = `${key}-0000-4000-8000-000000000000`;
  const session = { cwd, name: title, sessionId: id };
  const startedAt = Date.now();
  const transcript = join(config, "projects", folderSlug(cwd), `${id}.jsonl`);
  const registry = join(config, "sessions");
  let status: SessionStatus = "idle";
  let messagingSocketPath: string | undefined;
  let parentUuid: string | undefined;

  const write = (path: string, value: object): void => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(value));
  };
  const register = (): void => {
    const updatedAt = Date.now();
    const now = { messagingSocketPath, startedAt, status, statusUpdatedAt: updatedAt, updatedAt };
    write(join(registry, `${sleeper.pid}.json`), { ...session, ...now, pid: sleeper.pid });
  };
  const tell = async (path: string, body: object): Promise<void> => {
    await fetch(`${SidecarServer.loopback}/api/sessions/${key}/${path}`, {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method: "POST",
    }).catch((error: unknown) => console.error(`the test copy did not take ${path} of ${key}`, error));
  };
  const say = async ({ type, text, isFault }: Row): Promise<void> => {
    const uuid = randomUUID();
    const model = isFault ? "<synthetic>" : "claude-opus-5-5";
    const answered = { content: [{ text, type: "text" }], id: `msg_${uuid}`, model, stop_reason: "end_turn" };
    const row = {
      cwd,
      ...(isFault ? { isApiErrorMessage: true } : {}),
      message: { role: type, ...(type === "user" ? { content: text } : answered) },
      parentUuid: parentUuid ?? id,
      sessionId: id,
      timestamp: new Date().toISOString(),
      type,
      uuid,
    };
    parentUuid = uuid;
    mkdirSync(dirname(transcript), { recursive: true });
    appendFileSync(transcript, `${JSON.stringify(row)}\n`);
    await tell("live", { draft: [], entries: [row], path: transcript });
  };

  write(join(config, "jobs", key, "state.json"), { ...session, state: "working" });
  register();
  return {
    be: (next) => {
      status = next;
      register();
      void tell("running", { at: Date.now(), turn: next === "busy" });
    },
    cwd,
    id,
    key,
    listen: ({ socket, token }) => {
      messagingSocketPath = socket;
      writeFileSync(join(registry, `${sleeper.pid}.try.key`), token, { mode: 0o600 });
      register();
    },
    say,
    stop: () => void sleeper.kill(),
    tell,
    transcript,
  };
};

export const TestSessions = { start };
