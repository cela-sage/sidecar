import z from "zod";
import { Memories } from "~~/server/utils/person/memory";
import { OthersNotes } from "~~/server/utils/press/other/note";
import { HouseRule } from "~~/server/utils/rule/house";
import { route, SessionKey } from "~~/server/utils/route";
import { Copies, CopyKind, type CopySeen } from "~~/server/utils/rule/copy";
import { StartRules } from "~~/server/utils/rule/start";
import { ToolRules } from "~~/server/utils/rule/tools";
import { OwnAgents } from "~~/server/utils/team/own";
import { SeatFiles } from "~~/server/utils/team/seat-file";

const Body = z.object({
  seen: z.array(z.object({ kind: z.enum(CopyKind), hash: z.string() })).optional(),
});

interface Notes {
  texts?: string[];
  seen?: CopySeen[];
}

// A copy counts as held only once the mod says it handed the text over, so a turn the text never reached asks again.
export default route({ key: SessionKey, body: Body }, async ({ key, body: { seen } }): Promise<Notes> => {
  if (!(await OwnAgents.seatOf(key))) return {};
  if (seen) {
    for (const one of seen) Copies.keep({ ...one, key });
    return {};
  }
  const late = await StartRules.late(key);
  if (late.length) await ToolRules.keep(key);
  const renewed = late.length
    ? []
    : [HouseRule.noteOf(key), ...(await StartRules.changed(key)), ...(await ToolRules.changed(key))];
  const told = [Memories.noteOf(key), OthersNotes.noteOf(key)];
  const notes = [...late, SeatFiles.noteOf(key), ...renewed, ...told].flatMap((one) => one ?? []);
  if (!notes.length) return {};
  return { texts: notes.map((one) => one.text), seen: notes.map(({ kind, hash }) => ({ kind, hash })) };
});
