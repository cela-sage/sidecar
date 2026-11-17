import { homedir } from "node:os";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import type { Author } from "../channels/reach.ts";
import { TicketMentions } from "./mentions.ts";

export interface RaiseAsked {
  author: Author;
  text: string;
}

const isRaise = (text: string): boolean => Handles.of(text).some(({ word }) => word.toLowerCase() === "boss");

const namesPage = (text: string): boolean => {
  const folder = Sidecar.artifacts();
  return [folder, folder.replace(homedir(), "~")].some((one) => text.includes(`${one}/`));
};

const demandTicket = ({ author, text }: RaiseAsked): void => {
  if (author.who !== "DL" || !isRaise(text)) return;
  if (!namesPage(text) || TicketMentions.ticketsNamed(text).length) return;
  throw new Refusal(
    `a proposal to ${SidecarConfig.user()} is a ticket, and this @boss names a page and no ticket: sidecar task new "<title>", put the proposal in its description, then sidecar task <slug> label refine. An @boss about a ticket names its slug`,
    2,
  );
};

export const TicketProposal = { demandTicket };
