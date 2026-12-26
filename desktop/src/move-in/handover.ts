import type { Rectangle } from "electron";
import z from "zod";
import { Desktop } from "../../../lib/desktop.ts";
import { Json } from "../../../lib/json.ts";
import { MacApp } from "../../../lib/mac-app.ts";
import { Pace } from "../../../lib/pace.ts";
import { Processes } from "../../../lib/processes.ts";

export interface Handover {
  bounds: Rectangle;
  disk?: string;
  pid: number;
}

const FLAG = "--from-disk";
const LEAVE = "SIGUSR2";
const Told = z.object({
  bounds: z.object({ height: z.int(), width: z.int(), x: z.int(), y: z.int() }),
  disk: z.string().optional(),
  pid: z.int().positive(),
});

// Behind the window that opens it, which stands there until the new one covers it.
const open = (app: string, from: Handover): Promise<boolean> => MacApp.openBehind(app, FLAG, JSON.stringify(from));

const of = (argv: string[]): Handover | undefined => {
  const at = argv.indexOf(FLAG);
  return at < 0 ? undefined : Json.parse(Told, argv[at + 1] ?? "");
};

const isSidecar = async (pid: number): Promise<boolean> =>
  (await Processes.commandOf(pid)).includes(Desktop.program(`/${Desktop.name}.app`));

const signal = async ({ pid }: Handover, name: NodeJS.Signals): Promise<void> => {
  if (await isSidecar(pid)) process.kill(pid, name);
};

const leave = (from: Handover): Promise<void> => signal(from, LEAVE);

const end = async (from: Handover): Promise<void> => {
  await signal(from, "SIGTERM");
  await Pace.until(() => !Processes.isAlive(from.pid), { every: 100, within: 10_000 });
  if (from.disk) await MacApp.eject(from.disk);
};

const onLeave = (leaves: () => void): void => void process.on(LEAVE, leaves);

export const Handover = { end, leave, of, onLeave, open };
