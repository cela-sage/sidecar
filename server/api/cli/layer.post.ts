import z from "zod";
import { LayerLevel, Layers, type Layer } from "~~/lib/sidecar/layers";
import { PersonLayer } from "~~/server/utils/sessions/person-layer";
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

type Body = z.infer<typeof Body>;

const seatOf = async (key: string): Promise<Seat | undefined> => {
  const known = Seating.of(key);
  if (known) return known;
  await Roles.started();
  return Seating.of(key);
};

const layerOf = async ({
  session,
  level,
  cwd,
}: Pick<Body, "session" | "level" | "cwd">): Promise<Layer | undefined> => {
  const key = keyOf(session);
  const seat = await seatOf(key);
  if (level === "agent") return PersonLayer.of({ key, seat });
  return Layers.onPath({ seat, cwd }).find((one) => one.level === level);
};

export default defineEventHandler(async (event): Promise<{ text?: string }> => {
  const { transcript, source, ...ask } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const text = Layers.hookText({ layer: await layerOf(ask), transcript, source });
  return text ? { text } : {};
});
