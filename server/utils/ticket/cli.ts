import type { LaneFiled } from "../../../shared/types/workstream/lane.ts";
import type { CommentKind, TicketComment } from "../../../shared/types/ticket.ts";
import type { ReviewVerdict } from "../../../shared/types/workstream/history.ts";
import type { Priority, TicketLabel } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { LaneCli, type OnTask } from "../workstream/cli.ts";
import { TicketComments } from "./comments.ts";
import { Tickets } from "./fields.ts";
import { Reviews } from "./review.ts";

export interface ReviewAsked extends OnTask {
  verdict: ReviewVerdict;
  note?: string;
}

export interface TicketAsked extends OnTask {
  label?: TicketLabel;
  priority?: Priority;
  team?: string;
}

export interface CommentAsked extends OnTask {
  text?: string;
  kind?: CommentKind;
  attach?: string[];
}

const set = async ({ given, session, ...asked }: TicketAsked): Promise<LaneFiled> => ({
  file: Tickets.set({ ...LaneCli.targetOf({ given, session }), set: asked }),
});

const review = async ({ given, session, verdict, note }: ReviewAsked): Promise<LaneFiled> => ({
  file: Reviews.judge({ ...LaneCli.targetOf({ given, session }), verdict, ...filled({ note }) }),
});

const comment = async ({
  given,
  session,
  text,
  kind,
  attach,
}: CommentAsked): Promise<{ comments: TicketComment[] }> => {
  const target = LaneCli.targetOf({ given, session });
  if (!text?.trim() && !attach?.length) return { comments: TicketComments.read(target.given) };
  return {
    comments: await TicketComments.add({
      ...target,
      text: text ?? "",
      ...filled({ kind }),
      ...(attach?.length ? { attach } : {}),
    }),
  };
};

export const TicketCli = { comment, review, set };
