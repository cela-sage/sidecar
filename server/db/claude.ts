import z, { type ZodType } from "zod";
import { LoginMethod } from "../../shared/types/account.ts";
import type { ClaudeSetup, ClaudeState } from "../../shared/types/claude.ts";
import type { Download } from "../../shared/types/download.ts";

const state: ZodType<ClaudeState> = z.object({
  installed: z.object({ version: z.string(), installedAt: z.number().optional() }).optional(),
  latest: z.string().optional(),
  checkedAt: z.number().optional(),
  isUpdating: z.boolean(),
  failure: z.string().optional(),
  isNew: z.boolean(),
  isAutomatic: z.boolean(),
  behind: z.number().optional(),
  agreed: z.string().optional(),
  restarting: z.number().optional(),
  failed: z.array(z.string()).optional(),
});

const download: ZodType<Download> = z.object({
  from: z.string(),
  loaded: z.number(),
  total: z.number().optional(),
  leftMs: z.number().optional(),
  version: z.string(),
});

const setup: ZodType<ClaudeSetup> = z.union([
  z.object({ kind: z.enum(["ready", "missing"]) }),
  z.object({ kind: z.literal("installing"), download: download.optional() }),
  z.object({ kind: z.literal("failed"), reason: z.string() }),
  z.object({ kind: z.literal("signed-out"), reason: z.string().optional() }),
  z.object({ kind: z.literal("signing-in"), method: z.enum(LoginMethod) }),
]);

/** What the events about Claude Code carry. */
export const ClaudeShapes = { setup, state };
