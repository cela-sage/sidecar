import z from "zod";
import { MemoryPart } from "~~/shared/types/person";
import { Memories } from "~~/server/utils/person/memory";
import { ownRoute, SessionKey } from "~~/server/utils/route";

const Id = z.string().regex(/^[0-9a-f]{12}$/);
const Text = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^\r\n]*$/, "one line");
const Body = z.object({
  changes: z.array(z.object({ id: Id, part: z.enum(MemoryPart), after: Id.optional(), text: Text.optional() })),
});

export default ownRoute({ key: SessionKey, body: Body }, ({ key, body: { changes } }) =>
  Memories.change({ key, changes }),
);
