import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { andList, does } from "../../../shared/utils/text.ts";
import { DismissTargets } from "../tasks/dismissal/targets.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { WrapHold } from "./hold.ts";
import { WrapSeats } from "./seats.ts";

const Body = z.object({
  session: z.string(),
  /** By name or key, and everyone at work where nobody is named. */
  targets: z.array(z.string().trim().min(1)),
  project: z.string().optional(),
  isResumed: z.boolean().optional(),
});

export type WrapAsking = z.infer<typeof Body>;

export interface WrapAsked {
  said: string;
}

/** Has agents wrap up because the user wants it, however much of the plan is left. */
const run = async ({ session, targets, project, isResumed = false }: WrapAsking): Promise<WrapAsked> => {
  const caller = TaskCaller.of(session);
  if (caller.who !== "YOU" && caller.who !== "EA" && caller.who !== "PL")
    throw new Refusal("only Chief of Staff and a Project Lead ask agents to wrap up, when the user wants it", 2);
  const within = TaskCaller.projectOf({ caller, asked: project });
  const atWork = WrapSeats.working().filter(
    ({ key, seat }) => key !== caller.key && (!within || seat?.project === within),
  );
  const named = targets.map((one) => DismissTargets.resolve.agent(one, within).session);
  const idle = named.filter(({ key }) => !atWork.some((one) => one.key === key)).map(Seated.nameOf);
  if (idle.length) throw new Refusal(`${andList(idle)} ${does(idle.length, "is")} not working, so nobody was asked`, 2);
  const asked = named.length ? atWork.filter(({ key }) => named.some((one) => one.key === key)) : atWork;
  if (!asked.length) throw new Refusal("nobody is working, so there is nothing to wrap up", 2);
  const said = await WrapSeats.ask(asked, isResumed);
  return { said: named.length ? said : `${said} ${WrapHold.start(within)}` };
};

export const WrapAsk = { Body, run };
