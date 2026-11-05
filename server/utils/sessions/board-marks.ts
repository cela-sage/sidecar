import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { BoardStatus } from "../../../shared/types/turn.ts";
import { BoardNote } from "../../../shared/utils/board-note.ts";
import { deliver } from "./inbox.ts";

const Held = z.record(z.string(), z.enum(["pending", "in_progress", "completed"]));

const folder = (): string => join(Sidecar.home(), "board-marks");

const fileOf = (key: string): string => join(folder(), `${key}.json`);

const heldBy = (key: string): z.infer<typeof Held> => {
  try {
    return Held.parse(JSON.parse(readTextSafe(fileOf(key)) ?? "{}"));
  } catch {
    return {};
  }
};

const noteOf = (marks: z.infer<typeof Held>): string =>
  BoardNote.format(
    Object.entries(marks)
      .map(([id, status]) => `#${id} ${status}`)
      .join(", "),
  );

// The note stays on disk until a conversation took it, so one that is offline hears it when it wakes.
const tell = async (key: string): Promise<boolean> => {
  const marks = heldBy(key);
  if (!Object.keys(marks).length) return false;
  const { delivered } = await deliver({ key, text: JSON.stringify({ do: "tell", text: noteOf(marks) }), canWake: false });
  if (delivered) rmSync(fileOf(key), { force: true });
  return delivered;
};

const heard = (key: string, id: string, status: BoardStatus): Promise<boolean> => {
  mkdirSync(folder(), { recursive: true });
  writeFileSync(fileOf(key), JSON.stringify({ ...heldBy(key), [id]: status }));
  return tell(key);
};

export const BoardMarks = { heard, tell };
