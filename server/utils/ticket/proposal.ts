import { homedir } from "node:os";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import type { Author } from "../channels/reach.ts";
import { TaskFiles } from "../tasks/file.ts";

export interface RaiseAsked {
  file: TaskFile;
  author: Author;
  text: string;
}

const isRaise = (text: string): boolean => Handles.of(text).some(({ word }) => word.toLowerCase() === "boss");

const namesPage = (text: string): boolean => {
  const folder = Sidecar.artifacts();
  return [folder, folder.replace(homedir(), "~")].some((one) => text.includes(`${one}/`));
};

const namesTicket = (text: string): boolean => {
  const words = new Set(text.toLowerCase().split(/[^a-z0-9-]+/));
  return TaskFiles.all().some(({ slug, task }) => Workstreams.isTicket(task) && words.has(slug));
};

const demandTicket = ({ file, author, text }: RaiseAsked): void => {
  if (author.who !== "DL" || Workstreams.isTicket(file.task) || !isRaise(text)) return;
  if (!namesPage(text) || namesTicket(text)) return;
  throw new Refusal(
    `a proposal to ${SidecarConfig.user()} is a ticket, and this @boss names a page and no ticket: sidecar task new "<title>", put the proposal in its description, then sidecar task <slug> label refine. An @boss about a ticket names its slug`,
    2,
  );
};

export const TicketProposal = { demandTicket };
