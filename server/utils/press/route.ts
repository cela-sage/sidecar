import { renderMarkdown } from "comark/render";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import type { PressRouteCard } from "../../../shared/utils/press/index.ts";
import { Channels } from "../channel/post.ts";
import { Desk } from "../desk/index.ts";
import { Projects } from "../project/index.ts";
import type { Caller } from "../workstream/caller.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskLane } from "../workstream/lane.ts";
import { Tickets } from "../ticket/fields.ts";
import { PressPlaces } from "./places.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressStore } from "./store.ts";

type Context = PressContext<PressRouteCard>;

interface TicketSend {
  ticket: string;
  to: string;
  caller: Caller;
}

const handover = (context: Context): Promise<PressRecord> => {
  const { card, ask, author, spot } = context;
  if (ask.act === "no") return PressSettle.declined(spot);
  if (ask.to && author.who !== "EA") throw new Refusal("only Chief of Staff's card lets you pick another place", 2);
  const to = ask.to ?? card.to;
  if (!to) throw new Refusal("pick a place first", 2);
  return PressSettle.settle(spot, {
    slot: "card",
    run: async () => {
      const recipient = PressPlaces.recipientOf(to);
      const words = (await renderMarkdown({ nodes: card.handover })).trim();
      const posted = await Channels.post({
        given: recipient.channel,
        author: { by: author.key ?? spot.conversation, who: author.who },
        text: `@${recipient.key}\n\n${words}\n\n${SidecarConfig.user()} routed this with a press on my card.`,
      });
      return {
        line: `Routed to ${recipient.name} in #${recipient.channel}`,
        channel: recipient.channel,
        post: posted.id,
      };
    },
  });
};

const sendTicket = ({ ticket, to, caller }: TicketSend): PressMade => {
  const place = PressPlaces.placeOf(to);
  if (!place || place.kind === "agent")
    throw new Refusal(`a ticket goes to a domain or a team, and ${to} is neither`, 2);
  const file = TaskFiles.open(ticket);
  if (file.task.state !== "unassigned")
    throw new Refusal(`${file.task.id ?? file.slug} is in ${file.task.state} already, so it was not routed again`, 2);
  const team = place.kind === "team" ? to : undefined;
  const home = team ? Domains.named(place.project ?? "", place.domain ?? "")?.slug : to;
  if (!home) throw new Refusal(`#${to} sits in no domain, so the ticket has no backlog to land in`, 2);
  const assigned = TaskLane.assign({ given: file.slug, caller, project: home });
  const next = team ? Tickets.set({ given: file.slug, caller, set: { team } }) : assigned;
  const project = Projects.find(next.task.project);
  const handed = project ? Desk.handOff({ file: next, project }) : {};
  return { line: handed.lead ? `Sent to ${handed.lead}` : `Sent to #${to}`, channel: to, ticket: next.slug };
};

const placeFor = ({ ask, card }: Context, row: number): string | undefined =>
  ask.places?.[String(row)] ?? (ask.row === row ? ask.to : undefined) ?? card.rows[row]?.to;

const routeRow = (context: Context, row: number): Promise<PressRecord> => {
  const one = context.card.rows[row];
  const to = placeFor(context, row);
  if (!one) throw new Refusal("this card has no such row", 2);
  if (!to) throw new Refusal("pick a place first", 2);
  const caller = PressSettle.proposer(context);
  return PressSettle.settle(context.spot, { slot: row, run: () => sendTicket({ ticket: one.ticket, to, caller }) });
};

const rows = async (context: Context): Promise<PressRecord> => {
  const { ask, card, spot } = context;
  if (ask.act === "no") return PressSettle.declined(spot);
  if (typeof ask.row === "number") return routeRow(context, ask.row);
  if (!ask.isAll) throw new Refusal("a card of rows takes one row or all of them", 2);
  let record = PressStore.of(spot);
  for (const row of card.rows.keys()) {
    if (!PressSettle.isOpen(record, row) || !placeFor(context, row)) continue;
    record = await routeRow(context, row);
  }
  return record;
};

const route = (context: Context): Promise<PressRecord> =>
  context.card.rows.length ? rows(context) : handover(context);

export const PressRoutes = { route };
