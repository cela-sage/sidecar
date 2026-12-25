import z, { type ZodType } from "zod";
import { LoginMethod } from "../../shared/types/account.ts";
import type { ClaudeSetup, ClaudeState } from "../../shared/types/claude.ts";

const state: ZodType<ClaudeState> = z.object({
  installed: z.object({ version: z.string(), installedAt: z.number().optional() }).optional(),
  latest: z.string().optional(),
  checkedAt: z.number().optional(),
  isUpdating: z.boolean(),
  output: z.array(z.string()),
  isNew: z.boolean(),
});

const setup: ZodType<ClaudeSetup> = z.union([
  z.object({ kind: z.enum(["ready", "missing", "installing"]) }),
  z.object({ kind: z.literal("failed"), reason: z.string() }),
  z.object({ kind: z.literal("signed-out"), reason: z.string().optional() }),
  z.object({ kind: z.literal("signing-in"), method: z.enum(LoginMethod) }),
]);

/** What the events about Claude Code carry. */
export const ClaudeShapes = { setup, state };
