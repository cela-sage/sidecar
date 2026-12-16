import z from "zod";
import { Documents } from "../../db/documents.ts";
import type { BoardStatus } from "../../../shared/types/board.ts";
import { BoardNote } from "../../../shared/utils/board.ts";
import { deliver } from "../conversation/reach/inbox.ts";

const Held = z.record(z.string(), z.enum(["pending", "in_progress", "completed"]));
const KIND = "board-marks";

const heldBy = (key: string): z.infer<typeof Held> => Documents.get({ kind: KIND, key, schema: Held }) ?? {};

const noteOf = (marks: z.infer<typeof Held>): string =>
  BoardNote.format(
    Object.entries(marks)
      .map(([id, status]) => `#${id} ${status}`)
      .join(", "),
  );

// The note stays held until a conversation took it, so one that is offline hears it when it wakes.
const tell = async (key: string): Promise<boolean> => {
  const marks = heldBy(key);
  if (!Object.keys(marks).length) return false;
  const { delivered } = await deliver({
    key,
    text: JSON.stringify({ do: "tell", text: noteOf(marks) }),
    canWake: false,
  });
  if (delivered) Documents.drop(KIND, key);
  return delivered;
};

export interface BoardMarksHeardOptions {
  key: string;
  id: string;
  status: BoardStatus;
}

const heard = ({ key, id, status }: BoardMarksHeardOptions): Promise<boolean> => {
  Documents.put({ kind: KIND, key, value: { ...heldBy(key), [id]: status } });
  return tell(key);
};

export const BoardMarks = { heard, tell };
