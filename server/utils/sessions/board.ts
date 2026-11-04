import { readdirSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { BoardItem } from "../../../shared/types/turn.ts";

const Item = z.object({
  id: z.string(),
  subject: z.string(),
  activeForm: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed"]),
});

const itemOf = (file: string): BoardItem | undefined => {
  try {
    const { id, subject, status, activeForm } = Item.parse(JSON.parse(readTextSafe(file) ?? ""));
    return { id, subject, status, ...(activeForm ? { doing: activeForm } : {}) };
  } catch {
    return undefined;
  }
};

const of = (sessionId: string): BoardItem[] => {
  const dir = join(configRoot(), "tasks", sessionId);
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => itemOf(join(dir, name)) ?? [])
    .toSorted((a, b) => Number(a.id) - Number(b.id));
};

export const Board = { of };
