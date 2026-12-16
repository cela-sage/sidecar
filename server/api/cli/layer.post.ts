import z from "zod";
import { LayerLevel, Layers, type Layer } from "~~/lib/rule/layers";
import { Personality } from "~~/server/utils/personality";
import { PersonLayer } from "~~/server/utils/person/layer";
import { Profile } from "~~/server/utils/person/profile";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { Roles } from "~~/server/utils/conversation/process/role";
import { Seating } from "~~/server/utils/team/seating";
import type { Seat } from "~~/shared/types/conversation/status";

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

// The hook's CLI gives up at 30 s, so a spawn's first session waits at most 20 s of it for the draft.
const DRAFT_MS = 20_000;

const layerOf = async ({
  session,
  level,
  cwd,
  source,
}: Pick<Body, "session" | "level" | "cwd" | "source">): Promise<Layer | undefined> => {
  const key = keyOf(session);
  const seat = await seatOf(key);
  if (level === "profile") return Profile.layer({ seat });
  if (level !== "agent") return Layers.onPath({ seat, cwd }).find((one) => one.level === level);
  await Personality.awaitOf(key, source === "startup" ? DRAFT_MS : 0);
  return PersonLayer.of({ key, seat });
};

export default defineEventHandler(async (event): Promise<{ text?: string }> => {
  const { transcript, source, ...ask } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const text = Layers.hookText({ layer: await layerOf({ ...ask, source }), transcript, source });
  return text ? { text } : {};
});
