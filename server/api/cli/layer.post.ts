import z from "zod";
import { LayerLevel, Layers } from "~~/lib/sidecar/layers";
import { keyOf } from "~~/server/utils/sessions/paths";
import { Roles } from "~~/server/utils/sessions/roles";
import { Seating } from "~~/server/utils/sessions/seating";
import type { Seat } from "~~/shared/types/session";

const Body = z.object({
  session: z.string().min(8),
  level: z.enum(LayerLevel),
  transcript: z.string(),
  cwd: z.string(),
  source: z.string(),
});

const seatOf = async (key: string): Promise<Seat | undefined> => {
  const known = Seating.of(key);
  if (known) return known;
  await Roles.started();
  return Seating.of(key);
};

export default defineEventHandler(async (event): Promise<{ text?: string }> => {
  const { session, ...ask } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const text = Layers.hookText({ ...ask, seat: await seatOf(keyOf(session)) });
  return text ? { text } : {};
});
