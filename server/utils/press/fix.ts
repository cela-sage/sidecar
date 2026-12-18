import { SidecarConfig } from "../../../lib/config.ts";
import { errorText } from "../../../lib/text.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { PressAction, PressActionCard } from "../../../shared/utils/press/index.ts";
import { QaSeat } from "../../../shared/utils/qa.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Domains } from "../project/domain.ts";
import type { PressContext, PressFailed } from "./settle.ts";
import { PressTell } from "./tell.ts";

type Context = PressContext<PressActionCard>;

export interface FailedAct {
  action: PressAction;
  row?: number;
}

interface Telling extends FailedAct {
  context: Context;
  reason: string;
}

const isLive = ({ task }: TaskFile): boolean => !Workstreams.isArchived(task.state);

const placesOf = (project?: string): string => {
  if (!project)
    return "Your conversation sits on no project, so `sidecar domain list --project <key>` shows the places.";
  const domains = Domains.all(project)
    .filter(isLive)
    .map((domain) => {
      const teams = Domains.teamsOf(domain).filter((team) => isLive(team) && !QaSeat.isTeam(team));
      return teams.length ? `${domain.slug} (${teams.map((team) => team.slug).join(", ")})` : domain.slug;
    });
  return `The domains of ${project}, with their teams: ${domains.join(", ") || "none yet"}.`;
};

const textOf = ({ context: { id, author }, action, row, reason }: Telling): string => {
  const what = `to ${action.act} "${action.title ?? action.ticket ?? ""}"`;
  const pressed = typeof row === "number" ? `row ${row + 1} of your card, ${what},` : `your card ${what},`;
  const again = id ? `Send the corrected card with id="${id}", so it replaces this one.` : "Send a corrected card.";
  return [
    `${SidecarConfig.user()} pressed ${pressed} and it was not done: ${reason.replace(/\.$/, "")}.`,
    placesOf(author.seat?.project),
    again,
  ].join(" ");
};

// The refusal is the agent's to fix, so only one that missed the agent stays failed and keeps the user's press.
const of =
  (context: Context, failed: FailedAct) =>
  async (reason: string): Promise<PressFailed> => {
    const text = textOf({ context, ...failed, reason });
    const missed = await PressTell.tell(context, { text, what: "the reason" }).catch((error: unknown) =>
      errorText(error),
    );
    if (missed) return { state: "failed", line: `Not done, and ${missed}` };
    return { state: "returned", line: `Not done, and ${context.name} is fixing it` };
  };

export const PressFixes = { of };
