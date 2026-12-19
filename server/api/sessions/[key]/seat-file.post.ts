import z from "zod";
import { HouseRule } from "~~/server/utils/rule/house";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Copies, CopyKind, type CopySeen } from "~~/server/utils/rule/copy";
import { SeatFiles } from "~~/server/utils/team/seat-file";

const Body = z.object({ seen: z.array(z.object({ kind: z.enum(CopyKind), hash: z.string() })).optional() });

// A copy counts as held only once the hook says it printed the line, so a prompt the line never reached asks again.
export default defineEventHandler(async (event): Promise<{ text?: string; seen?: CopySeen[] }> => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) return {};
  const { seen } = Body.catch({}).parse(await readBody(event).catch(() => undefined));
  if (seen) {
    for (const one of seen) Copies.keep({ ...one, key });
    return {};
  }
  const notes = [SeatFiles.noteOf(key), HouseRule.noteOf(key)].flatMap((one) => (one ? [one] : []));
  if (!notes.length) return {};
  return { text: notes.map((one) => one.line).join("\n"), seen: notes.map(({ kind, hash }) => ({ kind, hash })) };
});
