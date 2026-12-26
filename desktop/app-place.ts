import { existsSync } from "node:fs";
import { access, constants, mkdir, mkdtemp, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Desktop } from "../lib/desktop.ts";
import { MacApp } from "../lib/mac-app.ts";
import { errorText } from "../lib/text.ts";

export interface Placing {
  app: string;
  built: string;
}
interface Swap {
  app: string;
  replaced: string;
  staged: string;
}

const canWrite = async (folder: string): Promise<boolean> => !(await access(folder, constants.W_OK).catch(errorText));

/** Where a new Sidecar goes: over the one that is there, else to everyone's Applications where that takes no password. */
const target = async (): Promise<string> => {
  const app = Desktop.app();
  return !existsSync(app) && (await canWrite(dirname(Desktop.everyones))) ? Desktop.everyones : app;
};

const swap = async ({ app, replaced, staged }: Swap): Promise<void> => {
  if (existsSync(app)) await rename(app, replaced);
  try {
    await rename(staged, app);
  } catch (error) {
    if (existsSync(replaced)) await rename(replaced, app);
    throw error;
  }
};

// Staged out of sight of any launcher, which would list a half-copied app and keep its name, then swapped in by rename.
const put = async ({ app, built }: Placing): Promise<void> => {
  const scratch = await mkdtemp(join(tmpdir(), "sidecar-install-"));
  const staged = join(scratch, `${Desktop.name}.app`);
  try {
    await MacApp.copy(built, staged);
    await mkdir(dirname(app), { recursive: true });
    await swap({ app, replaced: join(scratch, "replaced"), staged });
  } finally {
    await MacApp.remove(scratch);
  }
};

export const AppPlace = { put, target };
