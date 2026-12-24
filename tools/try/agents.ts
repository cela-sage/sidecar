import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import z from "zod";
import { Json } from "../../lib/json.ts";

const LAUNCHED = "[launch] echo ";
const Launched = z.object({ key: z.string(), title: z.string().optional() });
const DAY_SECONDS = 86_400;

/** Stands a sleeping process in for each agent a test copy would start, so it shows as online and never answers. */
const standIn = (config: string): { hear: (line: string) => void; stop: () => void } => {
  const sleepers: ChildProcess[] = [];
  const write = (path: string, value: object): void => {
    mkdirSync(dirname(join(config, path)), { recursive: true });
    writeFileSync(join(config, path), JSON.stringify(value));
  };
  const hear = (line: string): void => {
    const launched = line.startsWith(LAUNCHED) && Json.parse(Launched, line.slice(LAUNCHED.length));
    if (!launched) return;
    const { key, title } = launched;
    const sleeper = spawn("sleep", [String(DAY_SECONDS)], { stdio: "ignore" });
    sleepers.push(sleeper);
    const session = { cwd: homedir(), name: title, sessionId: `${key}-0000-4000-8000-000000000000` };
    const startedAt = Date.now();
    write(`jobs/${key}/state.json`, { ...session, state: "working" });
    write(`sessions/${sleeper.pid}.json`, {
      ...session,
      pid: sleeper.pid,
      startedAt,
      status: "idle",
      updatedAt: startedAt,
    });
  };
  const stop = (): void => {
    for (const sleeper of sleepers) sleeper.kill();
  };
  return { hear, stop };
};

export const Agents = { standIn };
