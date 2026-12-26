import z from "zod";
import type { FileVersion } from "../../../shared/types/version.ts";

export const VersionRow = z.object({
  path: z.string(),
  turn: z.number(),
  at: z.number(),
  by: z.string(),
  sha: z.string(),
  bytes: z.number(),
  added: z.number(),
  removed: z.number(),
  created: z.boolean().optional(),
  deleted: z.boolean().optional(),
}) satisfies z.ZodType<FileVersion>;
