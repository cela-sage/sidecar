import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listDir } from "../../../lib/file.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Stamp, type StampFields } from "../../../lib/artifact/stamp.ts";

const MOVED: Record<string, StampFields> = {
  assigned: { state: "backlog" },
  assessed: { state: "backlog", label: "refined" },
};

// The stamps are files, so the database migration that renames these two states cannot reach them, and this runs beside it.
const move = (): string[] => {
  const dir = Sidecar.artifacts();
  const moved: string[] = [];
  for (const name of listDir(dir).filter((one) => one.endsWith(".md"))) {
    const path = join(dir, name);
    const text = readFileSync(path, "utf8");
    const patch = MOVED[Stamp.fields(text).state ?? ""];
    if (!patch) continue;
    writeFileSync(path, Stamp.write(text, patch));
    moved.push(name);
  }
  if (moved.length) console.info(`[tasks] moved ${moved.length} stamps to the backlog state: ${moved.join(", ")}`);
  return moved;
};

export const OldStates = { move };
