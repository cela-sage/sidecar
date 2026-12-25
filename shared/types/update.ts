import z from "zod";

/** One release as the feed tells it, in the fields Squirrel reads, which is Electron's updater on a Mac. */
export const AppRelease = z.object({
  pub_date: z.string(),
  sha256: z.string(),
  size: z.number().positive(),
  url: z.url(),
  version: z.string().min(1),
});
export type AppRelease = z.infer<typeof AppRelease>;

interface UpdateSteps {
  /** A checkout, which git updates, or a test copy with no next version of its own. */
  off: object;
  current: object;
  available: { release: AppRelease };
  downloading: { release: AppRelease; received: number };
  ready: { release: AppRelease };
  installing: { release: AppRelease };
  /** `isByHand` is a failure that another try would only repeat, so the user downloads the disk image. */
  failed: { release: AppRelease; reason: string; isByHand: boolean };
}

export type UpdateStepKind = keyof UpdateSteps;

/** How far this Mac is on the way to Sidecar's next version. */
export type UpdateStep<K extends UpdateStepKind = UpdateStepKind> = {
  [P in K]: { kind: P } & UpdateSteps[P];
}[K];

interface UpdateEvents {
  started: object;
  /** `isHeld` is its download lying on the disk already. */
  found: { release: AppRelease; isHeld: boolean };
  received: { bytes: number };
  stopped: object;
  downloaded: object;
  installing: object;
  refused: { reason: string; isByHand: boolean };
}

export type UpdateEventKind = keyof UpdateEvents;

export type UpdateEvent<K extends UpdateEventKind = UpdateEventKind> = {
  [P in K]: { kind: P } & UpdateEvents[P];
}[K];

/** What the desktop app tells its page: the version that runs, and the way to the next one. */
export interface AppUpdate {
  version: string;
  step: UpdateStep;
}

export const UpdatePress = z.enum(["go", "stop", "by-hand"]);
export type UpdatePress = z.infer<typeof UpdatePress>;
