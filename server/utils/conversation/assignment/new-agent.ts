import { Refusal } from "../../../../lib/refusal.ts";
import type { Seat } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ProjectHome } from "../../project/home.ts";
import { Raises } from "../../tasks/raises.ts";
import { Teams } from "../../tasks/teams.ts";
import { Places, type Where } from "../../team/place.ts";
import { Seats, type SeatTerms } from "../../team/seats.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import type { Caller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { liveSessions } from "../list/index.ts";
import { Probes } from "../process/probe.ts";
import { Roles } from "../process/role.ts";
import { Builders } from "./builder.ts";

export interface AgentAsked extends Where {
  me: string;
  text: string;
  cwd?: string;
  model?: string;
  effort?: string;
  agent?: string;
  isRaised?: boolean;
  probe?: string;
}

export interface AgentStarted {
  key: string;
  cwd: string;
  note?: string;
  raised?: Required<SeatTerms>;
}

interface Seated {
  seat: Seat;
  cwd: string;
  probe?: string;
  team?: TaskFile;
  ticket?: TaskFile;
  agent?: string;
  note?: string;
}

interface Raised {
  team: TaskFile;
  caller: Caller;
}

const seated = async (asked: AgentAsked): Promise<Seated> => {
  const { domain, team: teamAsked, ticket: ticketAsked } = asked;
  const where = Places.workstreamOf(teamAsked ? filled({ domain, team: teamAsked }) : asked);
  const ticket = TicketTasks.toHand(ticketAsked);
  const agent = asked.agent ?? Places.builderAt(where);
  const seat = Places.seatOf({ where, ...filled({ agent }) });
  const probe = Probes.ownerOf(asked);
  if (Builders.is(agent) && !asked.cwd && !probe) Builders.demandOneFolder(seat);
  const cwd = asked.cwd ?? probe ?? (await ProjectHome.folderFor(seat));
  if (!cwd) throw new Refusal(`${where.slug} has no project folder to start in, so give its \`cwd\``, 2);
  const team = seat.team ? TaskFiles.open(seat.team) : undefined;
  const { role } = seat;
  const capped = team && Teams.isCapped(role) ? { team, role } : undefined;
  const note =
    capped &&
    Teams.noteOf({
      team: capped.team,
      seat: capped.role,
      held: Teams.heldBy({ team: capped.team, sessions: liveSessions(), seat: capped.role }) + 1,
    });
  return {
    seat,
    cwd,
    ...filled({ probe, team, ticket, agent, note }),
  };
};

const raisedFor = (asked: AgentAsked, { team, agent }: Seated): Raised => {
  if (!team || !Builders.is(agent))
    throw new Refusal(
      "`raised` starts an Individual Contributor in a team, so it takes a `team` and no other `agent`",
      2,
    );
  return { team, caller: Builders.raiserOf(asked) };
};

const start = async (asked: AgentAsked): Promise<AgentStarted> => {
  const { me, text, isRaised } = asked;
  const placed = await seated(asked);
  const { seat, team, ticket, cwd, agent, note, probe } = placed;
  if (Builders.is(agent)) Builders.demandStarter(me);
  const raised = isRaised ? raisedFor(asked, placed) : undefined;
  const teamSlug = team?.slug;
  const { model, effort } = raised ? Seats.raised(teamSlug) : asked;
  const onTerms = Builders.is(agent) && !model && !effort;
  const told = onTerms ? Seats.toldAtStart(teamSlug) : raised && Seats.toldRaised(Seats.raised(teamSlug));
  const ran = await Roles.launch({
    seat,
    ...filled({ agent, model, effort, from: me }),
    cwd,
    ...filled({ probe }),
    prompt: told ? `${text}\n\n${told}` : text,
    by: me || "YOU",
  });
  if ("failed" in ran) throw new Refusal(ran.failed, 2);
  if (!ran.key) throw new Refusal("claude started no conversation Sidecar could name", 2);
  if (ticket) TicketTasks.hand(ticket, ran.key);
  if (raised) Raises.record({ file: raised.team, caller: raised.caller, key: ran.key, team: teamSlug });
  return {
    key: ran.key,
    cwd,
    ...filled({ note }),
    ...(raised ? { raised: Seats.raised(teamSlug) } : {}),
  };
};

export const NewAgent = { start };
