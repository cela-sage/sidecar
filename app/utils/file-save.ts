import type { FileSave, FileUnshown } from "~~/shared/types/file";

export type SaveOutcome = { hash: string } | { isStale: boolean; refusal: string };

const UNSHOWN: Record<FileUnshown, string> = {
  "not-touched": "That file is outside this conversation's folder.",
  missing: "The file is no longer on disk.",
  "too-large": "The file is over 4 MB, too large to open here.",
  binary: "The file is binary, so there is nothing to edit.",
};

/** What a save came to: the file's new hash, or why it did not land and, once it changed on disk, how to load it. */
const outcomeOf = async (
  asked: Promise<FileSave>,
  reload = "Discard to load it, then edit again.",
): Promise<SaveOutcome> => {
  const reply = await asked.catch(() => undefined);
  if (!reply) return { isStale: false, refusal: "The save never reached Sidecar. Save again once Sidecar is back." };
  if (reply.saved) return { hash: reply.hash };
  return reply.reason === "changed-on-disk"
    ? { isStale: true, refusal: `The file changed on disk since you opened it. ${reload}` }
    : { isStale: false, refusal: UNSHOWN[reply.reason] };
};

export const FileSaves = { UNSHOWN, outcomeOf };
