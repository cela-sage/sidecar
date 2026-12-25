import z from "zod";
import { Git } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

const Lines = z.array(z.number().int().min(0));
const Body = z.union([
  z.object({ isOn: z.boolean(), paths: z.array(z.string().min(1)).min(1) }),
  z.object({
    from: z.string().min(1).optional(),
    isOn: z.boolean(),
    path: z.string().min(1),
    rows: z.object({ new: Lines, old: Lines }),
    stamp: z.string().min(1),
  }),
  z.object({ isOn: z.boolean(), path: z.string().min(1).optional(), turn: z.number().int().min(0) }),
]);

export default gitRoute({ body: Body }, async ({ cwd, key, onChange, body }): Promise<void> => {
  await Git.stage(cwd, "turn" in body ? { ...body, key } : body);
  onChange();
});
