import z from "zod";
import { Streams } from "../../db/streams.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { failureText } from "../../../lib/text.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { TicketComment } from "../../../shared/types/ticket.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { TeamBoards } from "../team/board.ts";
import { TaskFiles } from "../workstream/file.ts";

const Stored = z.object({ at: z.string(), text: z.string() });

const streamOf = (slug: string): string => `ticket-comments:${slug}`;

const ticketOf = (given: string): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is no ticket, so it takes no comments`, 2);
  return file;
};

const stored = (slug: string): TicketComment[] => Streams.read({ stream: streamOf(slug), schema: Stored });

const read = (given: string): TicketComment[] => stored(ticketOf(given).slug);

const directionsOf = (slug: string): string | undefined => {
  const comments = stored(slug);
  if (!comments.length) return undefined;
  return [
    `${SidecarConfig.user()}'s comments on it are directions to follow on top of the description, oldest first, and where two disagree the later one wins:`,
    ...comments.map(({ text }, at) => `${at + 1}. "${text}"`),
  ].join("\n");
};

const noticeOf = (slug: string, text: string): string =>
  `${SidecarConfig.user()} commented on the ticket ${slug}. Follow it as a direction on top of its description, and over any earlier comment it disagrees with:\n"${text}"`;

const tell = async ({ slug, task }: TaskFile, text: string): Promise<void> => {
  const lead = task.team ? TeamBoards.leadOf(task.team, liveSessions()) : undefined;
  if (!lead) return void console.error(`[comments] ${slug} is running with no lead to hear its comment`);
  const sent = await deliver({ key: lead.key, text: noticeOf(slug, text), isHis: true });
  if (!sent.delivered)
    return void console.error(`[comments] ${slug} comment did not reach ${lead.key}: ${sent.reason}`);
  console.info(`[comments] ${slug} comment reached ${lead.key}`);
};

const add = (given: string, text: string): TicketComment[] => {
  const file = ticketOf(given);
  const said = text.trim();
  if (!said) throw new Refusal("a comment needs something to say", 2);
  Streams.append({ stream: streamOf(file.slug), body: { at: new Date().toISOString(), text: said } });
  if (file.task.state === "running")
    void tell(file, said).catch((error: unknown) =>
      console.error(`[comments] ${file.slug} comment did not reach its lead: ${failureText(error)}`),
    );
  return stored(file.slug);
};

export const TicketComments = { add, directionsOf, read };
