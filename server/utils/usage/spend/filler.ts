import { join } from "node:path";
import { Command } from "../../../../lib/command.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";

/** Counts every transcript in a process of its own, which gives the memory back once it ends. */
const run = async (): Promise<void> => {
  const script = join(Sidecar.root(), "server", "scripts", "spend-filler.ts");
  await Command.run([process.execPath, "--experimental-strip-types", "--max-semi-space-size=8", script]);
};

export const SpendFiller = { run };
