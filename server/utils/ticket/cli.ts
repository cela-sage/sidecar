import type { LaneFiled } from "../../../lib/sidecar/lane.ts";
import type { ReviewVerdict } from "../../../shared/types/history.ts";
import type { Priority, TicketLabel } from "../../../shared/types/task.ts";
import { LaneCli, type OnTask } from "../tasks/cli.ts";
import { Tickets } from "./fields.ts";
import { Reviews } from "./review.ts";

export interface ReviewAsked extends OnTask {
  verdict: ReviewVerdict;
  note?: string;
}

export interface TicketAsked extends OnTask {
  label?: TicketLabel;
  priority?: Priority;
  bug?: boolean;
  team?: string;
}

const set = async ({ given, session, ...asked }: TicketAsked): Promise<LaneFiled> => ({
  file: Tickets.set({ ...LaneCli.targetOf({ given, session }), set: asked }),
});

const review = async ({ given, session, verdict, note }: ReviewAsked): Promise<LaneFiled> => ({
  file: Reviews.judge({ ...LaneCli.targetOf({ given, session }), verdict, ...(note ? { note } : {}) }),
});

export const TicketCli = { review, set };
