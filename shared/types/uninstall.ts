import z from "zod";

export const UninstallAgent = z.object({ key: z.string(), who: z.string() });
export type UninstallAgent = z.infer<typeof UninstallAgent>;

export const UninstallPlan = z.object({
  agents: z.array(UninstallAgent),
  goes: z.array(z.string()),
  hasApp: z.boolean(),
  home: z.string(),
  server: z.number(),
  stays: z.array(z.string()),
});
export type UninstallPlan = z.infer<typeof UninstallPlan>;

export const UninstallUnsaved = z.object({ unsaved: z.array(z.string()) });
export type UninstallUnsaved = z.infer<typeof UninstallUnsaved>;

export const UninstallSize = z.object({ bytes: z.number() });
export type UninstallSize = z.infer<typeof UninstallSize>;

export const UninstallYes = z.object({ pass: z.string() });
export type UninstallYes = z.infer<typeof UninstallYes>;

export const UninstallGone = z.object({ gone: z.string() });
export type UninstallGone = z.infer<typeof UninstallGone>;

export const UninstallEnd = z.object({ worktrees: z.array(z.string()) });
export type UninstallEnd = z.infer<typeof UninstallEnd>;
