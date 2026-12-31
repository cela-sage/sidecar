import type { TicketCost } from "~~/shared/types/workstream/cost";
import { Count } from "../../../shared/utils/count.ts";
import { plural } from "../../../shared/utils/text.ts";
import { When } from "../../../shared/utils/when.ts";

const amount = ({ usd }: Pick<TicketCost, "usd">): string => (usd < 1 ? Count.money(usd) : `$${Math.round(usd)}`);

const line = ({ agents, ms, usd }: TicketCost): string => {
  const [first] = agents;
  const who = agents.length === 1 && first ? first.name : plural(agents.length, "agent");
  return `It took ${who} ${When.elapsed(ms)} and about ${amount({ usd })}`;
};

const tip = ({ agents }: TicketCost): string =>
  `At API prices: ${agents.map(({ name, usd }) => `${name} ${Count.money(usd)}`).join(", ")}`;

export const TicketPrice = { amount, line, tip };
