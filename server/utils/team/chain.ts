import { Env } from "../../../lib/env.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "./seating.ts";

const BELOW_A_PROJECT_LEAD: readonly Role[] = ["DL", "AL", "IC"];

export interface ChainStep {
  from: string;
  to: string;
}

const wasWrittenTo = ({ from, to }: ChainStep): boolean => {
  const key = Moves.latest(to);
  const since = new Date(Date.now() - Env.message.answerMs).toISOString();
  return Events.read(0, ["relay.sent"]).events.some(
    (one) =>
      one.topic === "relay.sent" &&
      one.at > since &&
      Moves.latest(one.data.from) === Moves.latest(from) &&
      Moves.latest(one.data.to) === key,
  );
};

/** Chief of Staff hears from Project Leads, so anyone below one reaches it only to answer what it asked them. */
const demand = ({ from, to }: ChainStep): void => {
  const sender = Seating.of(from);
  if (!sender || !BELOW_A_PROJECT_LEAD.includes(sender.role) || Seating.of(to)?.role !== "EA") return;
  if (wasWrittenTo({ from: to, to: from })) return;
  const lead = sender.role === "DL" ? `your Project Lead, with \`project\` ${sender.project ?? ""}` : "your own lead";
  throw new Refusal(
    `Chief of Staff hears from the Project Leads, so tell ${lead.trim()}, what you know and what you would pick`,
    2,
  );
};

export const Chain = { demand };
