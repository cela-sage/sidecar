import z from "zod";
import { LayerLevel, Layers } from "~~/lib/sidecar/layers";
import { keyOf } from "~~/server/utils/sessions/paths";
import { Seating } from "~~/server/utils/sessions/seating";

const Body = z.object({
  session: z.string().min(8),
  level: z.enum(LayerLevel),
  transcript: z.string(),
  cwd: z.string(),
  source: z.string(),
});

// A SessionStart hook asks here, since the seat that picks the layers is kept in the sidecar's database.
export default defineEventHandler(async (event): Promise<{ text?: string }> => {
  const { session, ...ask } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const text = Layers.hookText({ ...ask, seat: Seating.of(keyOf(session)) });
  return text ? { text } : {};
});
