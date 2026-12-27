import z from "zod";

export const UninstallPlan = z.object({
  agents: z.array(z.string()),
  goes: z.array(z.string()),
  hasApp: z.boolean(),
  server: z.number(),
  stays: z.array(z.string()),
});
export type UninstallPlan = z.infer<typeof UninstallPlan>;

export const UninstallUnsaved = z.object({ unsaved: z.array(z.string()) });
export type UninstallUnsaved = z.infer<typeof UninstallUnsaved>;

export const UninstallYes = z.object({ pass: z.string() });
export type UninstallYes = z.infer<typeof UninstallYes>;

export const UninstallGone = z.object({ gone: z.string() });
export type UninstallGone = z.infer<typeof UninstallGone>;

export const UninstallEnd = z.object({ worktrees: z.array(z.string()) });
export type UninstallEnd = z.infer<typeof UninstallEnd>;
