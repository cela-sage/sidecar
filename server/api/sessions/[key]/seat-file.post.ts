import z from "zod";
import { HouseRule } from "~~/server/utils/rule/house";
import { route, SessionKey } from "~~/server/utils/route";
import { Copies, CopyKind, type CopySeen } from "~~/server/utils/rule/copy";
import { StartRules } from "~~/server/utils/rule/start";
import { SeatFiles } from "~~/server/utils/team/seat-file";

const Body = z.object({
  cwd: z.string().default(""),
  seen: z.array(z.object({ kind: z.enum(CopyKind), hash: z.string() })).optional(),
});

interface Notes {
  texts?: string[];
  seen?: CopySeen[];
}

// A copy counts as held only once the mod says it handed the text over, so a turn the text never reached asks again.
export default route({ key: SessionKey, body: Body }, async ({ key, body: { cwd, seen } }): Promise<Notes> => {
  if (seen) {
    for (const one of seen) Copies.keep({ ...one, key });
    return {};
  }
  const late = await StartRules.late({ key, cwd });
  const changed = [SeatFiles.noteOf(key), late.length ? undefined : HouseRule.noteOf(key)];
  const notes = [...late, ...changed.flatMap((one) => one ?? [])];
  if (!notes.length) return {};
  return { texts: notes.map((one) => one.text), seen: notes.map(({ kind, hash }) => ({ kind, hash })) };
});
