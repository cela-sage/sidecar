import { spawn } from "node:child_process";
import z from "zod";
import { errorText } from "../../lib/text.ts";
import { ServerCall } from "../client.ts";

const USAGE =
  "sidecar probe -- <command> [args...] runs a check in a throwaway folder the sidecar makes outside every project, with SIDECAR_PROBE set to it, and when the check exits removes every conversation it started there and the folder, whatever the exit";

const Made = z.object({ dir: z.string() });
const Ended = z.object({ removed: z.array(z.string()), refused: z.array(z.string()) });

const body = (more: object = {}): object => ({ session: ServerCall.sessionOf(), ...more });

const ran = ([command = "", ...args]: string[], dir: string): Promise<number> =>
  new Promise((resolve) => {
    const child = spawn(command, args, { cwd: dir, stdio: "inherit", env: { ...process.env, SIDECAR_PROBE: dir } });
    const ignore = (): void => undefined;
    process.on("SIGINT", ignore);
    child.once("error", (error) => {
      console.error(`sidecar probe could not run ${command}: ${errorText(error)}`);
      resolve(127);
    });
    child.once("exit", (code, signal) => {
      process.off("SIGINT", ignore);
      resolve(code ?? (signal ? 128 : 1));
    });
  });

const ended = async (dir: string): Promise<void> => {
  const reply = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/probe/end",
    body: body({ dir }),
    reply: Ended,
    isOnce: true,
  }).catch((error: unknown) => {
    console.error(`probe  the sidecar did not answer, so ${dir} and what started there stay: ${errorText(error)}`);
    return undefined;
  });
  if (!reply) return;
  console.error(`probe  removed ${reply.removed.length ? reply.removed.join(" ") : "no conversation"} and ${dir}`);
  for (const line of reply.refused) console.error(`probe  kept ${line}`);
};

const run = async (argv: string[]): Promise<number> => {
  const at = argv.indexOf("--");
  const command = at < 0 ? argv : argv.slice(at + 1);
  if (!command.length || command[0] === "--help") {
    console.log(USAGE);
    return command.length ? 0 : 2;
  }
  const { dir } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/probe/start",
    body: body(),
    reply: Made,
    isOnce: true,
  });
  const code = await ran(command, dir);
  await ended(dir);
  return code;
};

export const ProbeCommand = { run };
