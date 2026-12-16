import z from "zod";
import { MaskBox } from "./masks.ts";

// What a run writes as index.json beside its shots, read again by the next run and by the compare.
export const Entry = z.object({
  area: z.string(),
  id: z.string(),
  screen: z.string(),
  state: z.string(),
  path: z.string(),
  steps: z.array(z.string()),
  width: z.number(),
  theme: z.enum(["light", "dark"]),
  file: z.string(),
  missed: z.string().optional(),
  refused: z.array(z.string()).optional(),
  masks: z.array(MaskBox).optional(),
  absent: z.boolean().optional(),
  note: z.string().optional(),
});
export type Entry = z.infer<typeof Entry>;
export const Manifest = z.object({ url: z.string(), height: z.number(), entries: z.array(Entry) });
export type Manifest = z.infer<typeof Manifest>;
