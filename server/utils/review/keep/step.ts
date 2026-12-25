import { isAbsolute, join } from "node:path";
import z from "zod";
import { Books } from "./book.ts";
import { Tells } from "./tell.ts";
import { Track } from "./track.ts";

const Hunk = z.object({ newStart: z.number(), newLines: z.number(), lines: z.array(z.string()) });

export const ReviewStep = z.discriminatedUnion("event", [
  z.object({ event: z.literal("baseline"), path: z.string() }),
  z.object({ event: z.literal("touched"), path: z.string() }),
  z.object({ event: z.literal("patch"), files: z.array(z.object({ path: z.string(), hunks: z.array(Hunk) })) }),
  z.object({ event: z.literal("turn") }),
  z.object({ event: z.literal("recheck") }),
]);
export type ReviewStep = z.infer<typeof ReviewStep>;

export interface ReviewHeard {
  session: string;
  cwd: string;
  step: ReviewStep;
}

export interface ReviewNotes {
  /** What the agent has yet to hear about what the user undid. */
  tells: string[];
}

const run = async ({ session, cwd, step }: ReviewHeard): Promise<ReviewNotes> => {
  const at = (path: string): { session: string; path: string } => ({
    session,
    path: isAbsolute(path) ? path : join(cwd, path),
  });
  if (step.event === "baseline") await Track.baseline(at(step.path));
  if (step.event === "touched") await Track.touched(at(step.path));
  if (step.event === "patch") for (const { path, hunks } of step.files) await Track.patched({ ...at(path), hunks });
  if (step.event === "recheck") await Track.recheck(session);
  if (step.event !== "turn") return { tells: [] };
  await Track.begin(session);
  return { tells: Tells.taken(session) };
};

/** Follows what the mod hands over as the agent works. */
export const hear = (heard: ReviewHeard): Promise<ReviewNotes> => Books.inTurn(heard.session, () => run(heard));
