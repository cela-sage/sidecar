import { join } from "node:path";
import { sumBy } from "es-toolkit";
import { Command } from "../../../../lib/command.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import type { GrownFile } from "./grown.ts";

export interface Filling<File extends GrownFile> {
  files: File[];
  read: (files: File[]) => Promise<void>;
  script: string;
}

const MOST_HERE_BYTES = 16 * 1024 * 1024;

const apart = async (script: string): Promise<void> => {
  const path = join(Sidecar.root(), "server", "scripts", script);
  await Command.run([process.execPath, "--experimental-strip-types", "--max-semi-space-size=8", path]);
};

/** Reads what is new here, or in a process of its own past 16 MB, because one that read gigabytes stays bigger for good. */
const run = async <File extends GrownFile>({ files, read, script }: Filling<File>): Promise<void> => {
  const bytes = sumBy(files, ({ offset, size }) => size - offset);
  await (bytes > MOST_HERE_BYTES ? apart(script) : read(files));
};

export const Filler = { run };
