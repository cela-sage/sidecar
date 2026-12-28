import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Desktop } from "../lib/desktop.ts";
import { canWrite } from "../lib/file.ts";
import { MacApp } from "../lib/mac-app.ts";
import { failureText } from "../lib/text.ts";

export interface Placing {
  app: string;
  built: string;
  orElse?: string;
}
interface Swap {
  app: string;
  replaced: string;
  staged: string;
}

const REFUSED = /EACCES|EPERM|permission denied|not permitted/i;

const isRefused = (error: unknown): boolean => REFUSED.test(failureText(error));

/** Where a new Sidecar goes: over the user's own, else to everyone's Applications where it is free and takes no password. */
const target = (): string => {
  const app = Desktop.app();
  if (Desktop.isMine(app)) return app;
  const isFree = !existsSync(Desktop.everyones) && canWrite(dirname(Desktop.everyones));
  return isFree ? Desktop.everyones : Desktop.own;
};

const swap = async ({ app, replaced, staged }: Swap): Promise<string> => {
  await mkdir(dirname(app), { recursive: true });
  if (existsSync(app)) await rename(app, replaced);
  try {
    await rename(staged, app);
  } catch (error) {
    if (existsSync(replaced)) await rename(replaced, app);
    throw error;
  }
  return app;
};

// Staged out of sight of any launcher, which would list a half-copied app and keep its name, then swapped in by rename.
const put = async ({ app, built, orElse = app }: Placing): Promise<string> => {
  const scratch = await mkdtemp(join(tmpdir(), "sidecar-install-"));
  const replaced = join(scratch, "replaced");
  const staged = join(scratch, `${Desktop.name}.app`);
  const elsewhere = (error: unknown): Promise<string> => {
    if (orElse === app || !isRefused(error)) throw error;
    return swap({ app: orElse, replaced, staged });
  };
  try {
    await MacApp.copy(built, staged);
    return await swap({ app, replaced, staged }).catch(elsewhere);
  } finally {
    await MacApp.remove(scratch);
  }
};

export const AppPlace = { isRefused, put, target };
