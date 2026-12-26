import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Desktop } from "../lib/desktop.ts";

interface Swap {
  app: string;
  replaced: string;
  staged: string;
}

const swap = ({ app, replaced, staged }: Swap): void => {
  if (existsSync(app)) renameSync(app, replaced);
  try {
    renameSync(staged, app);
  } catch (error) {
    if (existsSync(replaced)) renameSync(replaced, app);
    throw error;
  }
};

// Staged out of sight of any launcher, which would list a half-copied app and keep its name, then swapped in by rename.
const place = (built: string): void => {
  const app = Desktop.app();
  const scratch = mkdtempSync(join(tmpdir(), "sidecar-install-"));
  const staged = join(scratch, `${Desktop.name}.app`);
  try {
    execFileSync("cp", ["-R", built, staged]);
    mkdirSync(dirname(app), { recursive: true });
    swap({ app, replaced: join(scratch, "replaced"), staged });
  } finally {
    rmSync(scratch, { force: true, recursive: true });
  }
};

const [built] = process.argv.slice(2);
if (!built) throw new Error("name the built app to put in place");
place(built);
