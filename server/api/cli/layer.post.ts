import z from "zod";
import { LayerLevel, Layers } from "~~/lib/rule/layers";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { StartRules } from "~~/server/utils/rule/start";

const Body = z.object({
  session: z.string().min(8),
  level: z.enum(LayerLevel),
  transcript: z.string(),
  cwd: z.string(),
  source: z.string(),
});

// An agent that runs an older mod asks for one level at a time.
export default defineEventHandler(async (event): Promise<{ text?: string }> => {
  const { session, level, transcript, cwd, source } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const layers = await StartRules.layers({ key: keyOf(session), cwd, source });
  const text = Layers.hookText({ layer: layers.find((one) => one.level === level), transcript, source });
  return text ? { text } : {};
});
