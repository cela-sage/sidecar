import z from "zod";

export const AppRelease = z.object({
  pub_date: z.string(),
  sha256: z.string(),
  size: z.number().positive(),
  url: z.url(),
  version: z.string().min(1),
});
export type AppRelease = z.infer<typeof AppRelease>;

interface UpdateSteps {
  off: object;
  current: object;
  downloading: { release: AppRelease; received: number; leftMs?: number };
  broken: { release: AppRelease; received: number; reason: string };
  ready: { release: AppRelease };
  installing: { release: AppRelease };
  failed: { release: AppRelease; reason: string };
}

export type UpdateStepKind = keyof UpdateSteps;

export type UpdateStep<K extends UpdateStepKind = UpdateStepKind> = {
  [P in K]: { kind: P } & UpdateSteps[P];
}[K];

interface UpdateEvents {
  none: object;
  found: { release: AppRelease; isHeld: boolean };
  received: { bytes: number; leftMs?: number };
  broke: { reason: string };
  downloaded: object;
  installing: object;
  refused: { reason: string };
}

export type UpdateEventKind = keyof UpdateEvents;

export type UpdateEvent<K extends UpdateEventKind = UpdateEventKind> = {
  [P in K]: { kind: P } & UpdateEvents[P];
}[K];

export interface AppUpdate {
  version: string;
  step: UpdateStep;
}

export const UpdatePress = z.enum(["again", "by-hand", "restart"]);
export type UpdatePress = z.infer<typeof UpdatePress>;
