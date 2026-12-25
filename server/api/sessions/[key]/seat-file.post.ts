import z from "zod";
import { HouseRule } from "~~/server/utils/rule/house";
import { route, SessionKey } from "~~/server/utils/route";
import { Copies, CopyKind, type CopySeen } from "~~/server/utils/rule/copy";
import { SeatFiles } from "~~/server/utils/team/seat-file";

const Body = z.object({ seen: z.array(z.object({ kind: z.enum(CopyKind), hash: z.string() })).optional() });

// A copy counts as held only once the hook says it handed the text over, so a prompt the text never reached asks again.
export default route({ key: SessionKey, body: Body }, ({ key, body }): { texts?: string[]; seen?: CopySeen[] } => {
  if (body.seen) {
    for (const one of body.seen) Copies.keep({ ...one, key });
    return {};
  }
  const notes = [SeatFiles.noteOf(key), HouseRule.noteOf(key)].flatMap((one) => (one ? [one] : []));
  if (!notes.length) return {};
  return { texts: notes.map((one) => one.text), seen: notes.map(({ kind, hash }) => ({ kind, hash })) };
});
