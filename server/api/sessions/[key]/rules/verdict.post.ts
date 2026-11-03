import z from "zod";
import { Rules } from "~~/server/utils/sessions/rules";

const Body = z.object({
  decision: z.enum(["allow", "ask", "deny"]),
  id: z.string().min(1),
  rule: z.string().optional(),
});

export default defineEventHandler(async (event): Promise<{ heard: boolean }> => {
  const body = Body.safeParse(await readBody(event));
  if (!body.success) return { heard: false };
  const { id, decision, rule } = body.data;
  Rules.heard(id, { decision, ...(rule ? { rule } : {}) });
  return { heard: true };
});
