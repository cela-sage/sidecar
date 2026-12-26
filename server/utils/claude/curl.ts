import { Host } from "../../../lib/claude.ts";
import { Command, type CommandOutput } from "../../../lib/command.ts";

const ANSWER_MS = 30_000;

/** Reads a page with curl rather than fetch, since it takes this Mac's proxy. */
export const curl = (...args: string[]): Promise<CommandOutput> =>
  Command.run(["curl", "-sSL", ...args], { env: Host.env(), timeoutMs: ANSWER_MS });
